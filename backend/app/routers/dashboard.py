from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    AgentActivity,
    Interview,
    PerformanceReport,
    Project,
    Review,
    Submission,
    Task,
    User,
)
from app.security import get_current_user
from app.services.agents import AGENT_PROFILES

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary")
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role == "admin":
        projects = db.query(Project).all()
        tasks = db.query(Task).all()
        submissions = db.query(Submission).all()
        reviews = db.query(Review).all()
        interviews = db.query(Interview).all()
        reports = db.query(PerformanceReport).all()
        activities = (
            db.query(AgentActivity)
            .order_by(AgentActivity.created_at.desc())
            .limit(12)
            .all()
        )
    else:
        projects = db.query(Project).filter(Project.owner_id == current_user.id).all()
        project_ids = [p.id for p in projects]
        tasks = db.query(Task).filter(Task.project_id.in_(project_ids)).all() if project_ids else []
        submissions = db.query(Submission).filter(Submission.user_id == current_user.id).all()
        reviews = db.query(Review).filter(Review.project_id.in_(project_ids)).all() if project_ids else []
        interviews = db.query(Interview).filter(Interview.user_id == current_user.id).all()
        reports = db.query(PerformanceReport).filter(PerformanceReport.user_id == current_user.id).all()
        activities = (
            db.query(AgentActivity)
            .filter(AgentActivity.user_id == current_user.id)
            .order_by(AgentActivity.created_at.desc())
            .limit(12)
            .all()
        )

    total_projects = len(projects)
    active_tasks = sum(1 for t in tasks if t.status in {"todo", "in_progress"})
    completed_tasks = sum(1 for t in tasks if t.status == "done")
    pending_reviews = sum(1 for t in tasks if t.status == "in_review") + sum(
        1 for s in submissions if s.status == "submitted"
    )

    review_scores = [r.overall_score for r in reviews]
    interview_scores = [i.overall_score for i in interviews if i.status == "completed"]
    avg_review = round(sum(review_scores) / len(review_scores), 1) if review_scores else 0.0
    avg_interview = round(sum(interview_scores) / len(interview_scores), 1) if interview_scores else 0.0
    completion_rate = round((completed_tasks / len(tasks)) * 100, 1) if tasks else 0.0

    if reports:
        overall_score = round(reports[-1].overall_score, 1)
    elif review_scores or interview_scores or tasks:
        parts = [v for v in [avg_review, avg_interview, completion_rate] if v > 0]
        overall_score = round(sum(parts) / len(parts), 1) if parts else 0.0
    else:
        overall_score = 0.0

    # Compute AI employee status based on recent activities
    latest_by_role = {}
    for act in activities:
        if act.agent_role not in latest_by_role:
            latest_by_role[act.agent_role] = act

    ai_employees = []
    for role_key, profile in AGENT_PROFILES.items():
        recent = latest_by_role.get(role_key)
        ai_employees.append({
            "role": role_key,
            "name": profile["name"],
            "title": profile["title"],
            "avatar_initials": profile["avatar_initials"],
            "accent": profile["accent"],
            "specialty": profile["specialty"],
            "status": "Active" if recent else "Ready",
            "last_action": recent.summary if recent else f"{profile['name']} is online and ready to assist.",
            "last_active_at": recent.created_at.isoformat() if recent else None,
        })

    task_breakdown = {
        "todo": sum(1 for t in tasks if t.status == "todo"),
        "in_progress": sum(1 for t in tasks if t.status == "in_progress"),
        "in_review": sum(1 for t in tasks if t.status == "in_review"),
        "done": completed_tasks,
    }

    return {
        "metrics": {
            "total_projects": total_projects,
            "active_tasks": active_tasks,
            "completed_tasks": completed_tasks,
            "pending_reviews": pending_reviews,
            "overall_score": overall_score,
            "avg_review_score": avg_review,
            "avg_interview_score": avg_interview,
            "completion_rate": completion_rate,
        },
        "task_breakdown": task_breakdown,
        "ai_employees": ai_employees,
        "recent_activities": [
            {
                "id": a.id,
                "agent_role": a.agent_role,
                "action": a.action,
                "stage": a.stage,
                "summary": a.summary,
                "project_id": a.project_id,
                "created_at": a.created_at.isoformat(),
            }
            for a in activities
        ],
    }
