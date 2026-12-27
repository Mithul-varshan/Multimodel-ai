from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AgentActivity, Project, Task, User
from app.schemas import TaskCreate, TaskResponse, TaskUpdate
from app.security import get_current_user

router = APIRouter(prefix="/api/tasks", tags=["Tasks"])


def _verify_project_access(db: Session, project_id: int, user: User) -> Project:
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    if user.role != "admin" and project.owner_id != user.id:
        raise HTTPException(status_code=403, detail="Access denied.")
    return project


@router.get("", response_model=list[TaskResponse])
def list_tasks(
    project_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if project_id is not None:
        _verify_project_access(db, project_id, current_user)
        return (
            db.query(Task)
            .filter(Task.project_id == project_id)
            .order_by(Task.created_at.asc())
            .all()
        )

    if current_user.role == "admin":
        return db.query(Task).order_by(Task.created_at.desc()).all()

    user_project_ids = [
        p.id for p in db.query(Project.id).filter(Project.owner_id == current_user.id).all()
    ]
    if not user_project_ids:
        return []
    return (
        db.query(Task)
        .filter(Task.project_id.in_(user_project_ids))
        .order_by(Task.created_at.desc())
        .all()
    )


@router.post("", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = _verify_project_access(db, payload.project_id, current_user)
    task = Task(
        project_id=project.id,
        assignee_id=current_user.id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        status=payload.status,
        priority=payload.priority,
        assigned_by_agent="Student / Manager",
        due_date=payload.due_date,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.patch("/{task_id}", response_model=TaskResponse)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    project = _verify_project_access(db, task.project_id, current_user)

    old_status = task.status
    if payload.title is not None:
        task.title = payload.title.strip()
    if payload.description is not None:
        task.description = payload.description.strip()
    if payload.status is not None:
        task.status = payload.status
    if payload.priority is not None:
        task.priority = payload.priority
    if payload.due_date is not None:
        task.due_date = payload.due_date

    if payload.status and payload.status != old_status:
        db.add(
            AgentActivity(
                user_id=current_user.id,
                project_id=project.id,
                agent_role="manager",
                action="Kanban Status Update",
                stage="Student Development",
                summary=f"Task '{task.title}' moved from {old_status} to {payload.status}.",
            )
        )
        # Update project status if all tasks are done
        all_tasks = db.query(Task).filter(Task.project_id == project.id).all()
        if all_tasks and all((t.id == task.id and payload.status == "done") or (t.id != task.id and t.status == "done") for t in all_tasks):
            project.status = "completed"
            project.workflow_stage = "Final Report"
        elif payload.status == "in_review":
            project.workflow_stage = "Code Submission"

    db.commit()
    db.refresh(task)
    return task


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    _verify_project_access(db, task.project_id, current_user)
    db.delete(task)
    db.commit()
