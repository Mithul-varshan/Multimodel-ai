from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AgentActivity, Project, Review, Submission, Task, User
from app.schemas import (
    DeveloperAssistRequest,
    ReviewResponse,
    SubmissionCreate,
    SubmissionResponse,
)
from app.security import get_current_user
from app.services.agents import AGENT_PROFILES
from app.services.gemini_service import GeminiServiceError, generate_text
from app.services.langgraph_workflow import run_review_and_decision_workflow
from app.services.static_analyzer import analyze_code_statically

router = APIRouter(prefix="/api/workspace", tags=["Developer Workspace"])


@router.get("/submissions", response_model=list[SubmissionResponse])
def list_submissions(
    project_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Submission)
    if current_user.role != "admin":
        query = query.filter(Submission.user_id == current_user.id)
    if project_id is not None:
        query = query.filter(Submission.project_id == project_id)
    return query.order_by(Submission.created_at.desc()).all()


@router.post("/submissions", status_code=status.HTTP_201_CREATED)
def create_submission(
    payload: SubmissionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == payload.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    if current_user.role != "admin" and project.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied.")

    task: Task | None = None
    if payload.task_id:
        task = db.query(Task).filter(Task.id == payload.task_id, Task.project_id == project.id).first()
        if not task:
            raise HTTPException(status_code=404, detail="Task not found in this project.")

    submission = Submission(
        project_id=project.id,
        task_id=task.id if task else None,
        user_id=current_user.id,
        filename=payload.filename.strip() or "main.py",
        language=payload.language.strip() or "python",
        code_content=payload.code_content,
        notes=payload.notes.strip(),
        status="submitted",
    )
    db.add(submission)
    db.flush()

    if task:
        task.status = "in_review"
    project.workflow_stage = "Code Submission"

    db.add(
        AgentActivity(
            user_id=current_user.id,
            project_id=project.id,
            agent_role="developer",
            action="Code Submitted",
            stage="Code Submission",
            summary=f"{current_user.full_name} submitted {submission.filename} ({submission.language}).",
        )
    )

    review_record: Review | None = None
    workflow_trace: list[dict] = []

    if payload.request_review:
        try:
            wf = run_review_and_decision_workflow(
                project_title=project.title,
                acceptance_criteria=project.acceptance_criteria,
                filename=submission.filename,
                language=submission.language,
                code_content=submission.code_content,
            )
            ev = wf["reviewer_evaluation"]
            decision = wf["manager_decision"]
            workflow_trace = wf.get("workflow_trace", [])

            submission.status = "approved" if "Approved" in decision else "changes_requested"
            if task and "Approved" in decision:
                task.status = "done"
            project.workflow_stage = "Manager Decision"

            review_record = Review(
                submission_id=submission.id,
                project_id=project.id,
                reviewer_agent="Vikram Rao (AI Reviewer)",
                quality_score=ev["quality_score"],
                correctness_score=ev["correctness_score"],
                security_score=ev["security_score"],
                overall_score=ev["overall_score"],
                static_analysis_json=wf.get("static_analysis", {}),
                strengths=ev["strengths"],
                issues_found=ev["issues_found"],
                recommendations=ev["recommendations"],
                manager_decision=decision,
            )
            db.add(review_record)

            for step in workflow_trace:
                db.add(
                    AgentActivity(
                        user_id=current_user.id,
                        project_id=project.id,
                        agent_role=step.get("agent_role", "reviewer"),
                        action=step.get("stage", "Review Step"),
                        stage=step.get("stage", "Reviewer Evaluation"),
                        summary=step.get("summary", ""),
                        details_json=step,
                    )
                )
        except GeminiServiceError as exc:
            db.rollback()
            raise HTTPException(status_code=502, detail=str(exc))

    db.commit()
    db.refresh(submission)
    if review_record:
        db.refresh(review_record)

    return {
        "submission": SubmissionResponse.model_validate(submission),
        "review": ReviewResponse.model_validate(review_record) if review_record else None,
        "workflow_trace": workflow_trace,
    }


@router.post("/assist")
def developer_assist(
    payload: DeveloperAssistRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    static_info = analyze_code_statically(payload.code_content, payload.language) if payload.code_content.strip() else {}
    project_context = ""
    if payload.project_id:
        proj = db.query(Project).filter(Project.id == payload.project_id).first()
        if proj and (current_user.role == "admin" or proj.owner_id == current_user.id):
            project_context = f"\nProject: {proj.title}\nAcceptance Criteria:\n{proj.acceptance_criteria}"

    user_prompt = (
        f"Assistance Mode: {payload.mode.upper()}\n"
        f"Language: {payload.language}\n"
        f"{project_context}\n"
        f"Static Diagnostics: {static_info}\n\n"
        f"Student Question:\n{payload.question}\n\n"
        f"Current Code in Editor:\n```{payload.language}\n{payload.code_content[:10000]}\n```"
    )

    try:
        answer = generate_text(
            system_prompt=AGENT_PROFILES["developer"]["system_prompt"],
            user_prompt=user_prompt,
            temperature=0.35,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    db.add(
        AgentActivity(
            user_id=current_user.id,
            project_id=payload.project_id,
            agent_role="developer",
            action=f"AI Developer ({payload.mode})",
            stage="Developer Assistance",
            summary=f"Aria Chen assisted {current_user.full_name} in {payload.language} ({payload.mode} mode).",
        )
    )
    db.commit()

    return {
        "agent": AGENT_PROFILES["developer"]["name"],
        "mode": payload.mode,
        "static_analysis": static_info,
        "response": answer,
    }
