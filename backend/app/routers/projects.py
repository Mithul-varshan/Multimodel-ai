from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AgentActivity, Project, Task, User
from app.schemas import ProjectCreate, ProjectResponse, TaskResponse
from app.security import get_current_user
from app.services.gemini_service import GeminiServiceError
from app.services.langgraph_workflow import run_intake_and_planning_workflow

router = APIRouter(prefix="/api/projects", tags=["Projects"])


def _get_accessible_project(db: Session, project_id: int, user: User) -> Project:
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    if user.role != "admin" and project.owner_id != user.id:
        raise HTTPException(status_code=403, detail="Access denied to this project.")
    return project


@router.get("", response_model=list[ProjectResponse])
def list_projects(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Project)
    if current_user.role != "admin":
        query = query.filter(Project.owner_id == current_user.id)
    return query.order_by(Project.created_at.desc()).all()


@router.post("", status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    project = Project(
        owner_id=current_user.id,
        title=payload.title.strip(),
        client_name=payload.client_name.strip() or "Apex Digital Client",
        requirement_text=payload.requirement_text.strip(),
        acceptance_criteria="",
        workflow_stage="Client Requirement",
        status="active",
        deadline=payload.deadline or (now + timedelta(days=14)),
    )
    db.add(project)
    db.flush()

    created_tasks: list[Task] = []
    workflow_trace: list[dict] = []

    if payload.run_agent_workflow:
        try:
            wf_state = run_intake_and_planning_workflow(
                project_title=project.title,
                client_name=project.client_name,
                requirement_text=project.requirement_text,
            )
            project.requirement_text = wf_state.get("raw_requirement", project.requirement_text)
            project.acceptance_criteria = wf_state.get("acceptance_criteria", "")
            project.workflow_stage = "Student Development"
            workflow_trace = wf_state.get("workflow_trace", [])

            for task_spec in wf_state.get("generated_tasks", []):
                due_days = int(task_spec.get("due_days", 5))
                t = Task(
                    project_id=project.id,
                    assignee_id=current_user.id,
                    title=task_spec["title"],
                    description=task_spec.get("description", ""),
                    status="todo",
                    priority=task_spec.get("priority", "medium"),
                    assigned_by_agent="AI Manager",
                    due_date=now + timedelta(days=due_days),
                )
                db.add(t)
                created_tasks.append(t)

            for step in workflow_trace:
                db.add(
                    AgentActivity(
                        user_id=current_user.id,
                        project_id=project.id,
                        agent_role=step.get("agent_role", "manager"),
                        action=step.get("stage", "Workflow Step"),
                        stage=step.get("stage", "Manager Planning"),
                        summary=step.get("summary", ""),
                        details_json=step,
                    )
                )
        except GeminiServiceError as exc:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(exc),
            )
    else:
        db.add(
            AgentActivity(
                user_id=current_user.id,
                project_id=project.id,
                agent_role="client",
                action="Manual Requirement Logged",
                stage="Client Requirement",
                summary=f"Project '{project.title}' created and awaiting Manager planning.",
            )
        )

    db.commit()
    db.refresh(project)
    for t in created_tasks:
        db.refresh(t)

    return {
        "project": ProjectResponse.model_validate(project),
        "tasks": [TaskResponse.model_validate(t) for t in created_tasks],
        "workflow_trace": workflow_trace,
    }


@router.get("/{project_id}")
def get_project_detail(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = _get_accessible_project(db, project_id, current_user)
    tasks = db.query(Task).filter(Task.project_id == project.id).order_by(Task.created_at.asc()).all()
    activities = (
        db.query(AgentActivity)
        .filter(AgentActivity.project_id == project.id)
        .order_by(AgentActivity.created_at.desc())
        .all()
    )
    return {
        "project": ProjectResponse.model_validate(project),
        "tasks": [TaskResponse.model_validate(t) for t in tasks],
        "activities": [
            {
                "id": a.id,
                "agent_role": a.agent_role,
                "action": a.action,
                "stage": a.stage,
                "summary": a.summary,
                "created_at": a.created_at.isoformat(),
            }
            for a in activities
        ],
    }


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = _get_accessible_project(db, project_id, current_user)
    db.delete(project)
    db.commit()
