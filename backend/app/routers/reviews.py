from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AgentActivity, Project, Review, Submission, Task, User
from app.schemas import ReviewResponse
from app.security import get_current_user
from app.services.gemini_service import GeminiServiceError
from app.services.langgraph_workflow import run_review_and_decision_workflow

router = APIRouter(prefix="/api/reviews", tags=["Code Reviews"])


@router.get("")
def list_reviews(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role == "admin":
        reviews = db.query(Review).order_by(Review.created_at.desc()).all()
    else:
        project_ids = [
            p.id for p in db.query(Project.id).filter(Project.owner_id == current_user.id).all()
        ]
        if not project_ids:
            return []
        reviews = (
            db.query(Review)
            .filter(Review.project_id.in_(project_ids))
            .order_by(Review.created_at.desc())
            .all()
        )

    results = []
    for r in reviews:
        sub = db.query(Submission).filter(Submission.id == r.submission_id).first()
        proj = db.query(Project).filter(Project.id == r.project_id).first()
        results.append({
            "review": ReviewResponse.model_validate(r),
            "submission": {
                "id": sub.id,
                "filename": sub.filename,
                "language": sub.language,
                "code_content": sub.code_content,
                "status": sub.status,
                "created_at": sub.created_at.isoformat(),
            } if sub else None,
            "project_title": proj.title if proj else "Project",
        })
    return results


@router.post("/evaluate/{submission_id}")
def evaluate_submission(
    submission_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    submission = db.query(Submission).filter(Submission.id == submission_id).first()
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found.")
    project = db.query(Project).filter(Project.id == submission.project_id).first()
    if not project or (current_user.role != "admin" and project.owner_id != current_user.id):
        raise HTTPException(status_code=403, detail="Access denied.")

    try:
        wf = run_review_and_decision_workflow(
            project_title=project.title,
            acceptance_criteria=project.acceptance_criteria,
            filename=submission.filename,
            language=submission.language,
            code_content=submission.code_content,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    ev = wf["reviewer_evaluation"]
    decision = wf["manager_decision"]
    submission.status = "approved" if "Approved" in decision else "changes_requested"
    project.workflow_stage = "Manager Decision"

    if submission.task_id and "Approved" in decision:
        task = db.query(Task).filter(Task.id == submission.task_id).first()
        if task:
            task.status = "done"

    review = Review(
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
    db.add(review)

    for step in wf.get("workflow_trace", []):
        db.add(
            AgentActivity(
                user_id=current_user.id,
                project_id=project.id,
                agent_role=step.get("agent_role", "reviewer"),
                action=step.get("stage", "Review"),
                stage=step.get("stage", "Reviewer Evaluation"),
                summary=step.get("summary", ""),
                details_json=step,
            )
        )

    db.commit()
    db.refresh(review)
    return {
        "review": ReviewResponse.model_validate(review),
        "workflow_trace": wf.get("workflow_trace", []),
    }
