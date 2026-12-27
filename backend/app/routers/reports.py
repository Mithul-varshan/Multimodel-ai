from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    AgentActivity,
    Interview,
    PerformanceReport,
    Project,
    Review,
    Task,
    User,
)
from app.schemas import PerformanceReportResponse, ReportGenerateRequest
from app.security import get_current_user
from app.services.gemini_service import GeminiServiceError
from app.services.langgraph_workflow import run_final_report_workflow

router = APIRouter(prefix="/api/reports", tags=["Performance Reports"])


@router.get("", response_model=list[PerformanceReportResponse])
def list_reports(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(PerformanceReport)
    if current_user.role != "admin":
        query = query.filter(PerformanceReport.user_id == current_user.id)
    return query.order_by(PerformanceReport.created_at.desc()).all()


@router.post("/generate", response_model=PerformanceReportResponse, status_code=status.HTTP_201_CREATED)
def generate_performance_report(
    payload: ReportGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project: Project | None = None
    if payload.project_id:
        project = db.query(Project).filter(Project.id == payload.project_id).first()
        if not project or (current_user.role != "admin" and project.owner_id != current_user.id):
            raise HTTPException(status_code=404, detail="Project not found.")

    if project:
        tasks = db.query(Task).filter(Task.project_id == project.id).all()
        reviews = db.query(Review).filter(Review.project_id == project.id).all()
        project_title = project.title
    else:
        proj_ids = [p.id for p in db.query(Project.id).filter(Project.owner_id == current_user.id).all()]
        tasks = db.query(Task).filter(Task.project_id.in_(proj_ids)).all() if proj_ids else []
        reviews = db.query(Review).filter(Review.project_id.in_(proj_ids)).all() if proj_ids else []
        project_title = "All Student Workplace Projects"

    interviews = (
        db.query(Interview)
        .filter(Interview.user_id == current_user.id, Interview.status == "completed")
        .all()
    )

    completed_tasks = sum(1 for t in tasks if t.status == "done")
    task_completion_rate = round((completed_tasks / len(tasks)) * 100, 1) if tasks else 0.0
    code_quality_avg = round(sum(r.overall_score for r in reviews) / len(reviews), 1) if reviews else 0.0
    interview_score_avg = round(sum(i.overall_score for i in interviews) / len(interviews), 1) if interviews else 0.0

    non_zero = [v for v in [code_quality_avg, task_completion_rate, interview_score_avg] if v > 0]
    overall_score = round(sum(non_zero) / len(non_zero), 1) if non_zero else 0.0

    snapshot = {
        "student_name": current_user.full_name,
        "track": current_user.track,
        "total_tasks": len(tasks),
        "completed_tasks": completed_tasks,
        "task_completion_rate": task_completion_rate,
        "reviews_count": len(reviews),
        "code_quality_avg": code_quality_avg,
        "completed_interviews": len(interviews),
        "interview_score_avg": interview_score_avg,
        "overall_score": overall_score,
    }

    try:
        wf = run_final_report_workflow(project_title=project_title, metrics_snapshot=snapshot)
    except GeminiServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    final_data = wf.get("final_report", {})
    workflow_trace = [
        {"stage": "Client Requirement", "agent_role": "client", "status": "completed"},
        {"stage": "Manager Planning", "agent_role": "manager", "status": "completed"},
        {"stage": "Task Creation", "agent_role": "manager", "status": "completed"},
        {"stage": "Student Development", "agent_role": "developer", "status": "completed" if task_completion_rate >= 50 else "in_progress"},
        {"stage": "Reviewer Evaluation", "agent_role": "reviewer", "status": "completed" if reviews else "pending"},
        {"stage": "Manager Decision", "agent_role": "manager", "status": "completed" if reviews else "pending"},
        {"stage": "Final Report", "agent_role": "manager", "status": "completed"},
    ]

    report = PerformanceReport(
        user_id=current_user.id,
        project_id=project.id if project else None,
        overall_score=overall_score,
        code_quality_avg=code_quality_avg,
        task_completion_rate=task_completion_rate,
        interview_score_avg=interview_score_avg,
        manager_summary=final_data.get("manager_summary", ""),
        strengths=final_data.get("strengths", ""),
        improvement_areas=final_data.get("improvement_areas", ""),
        workflow_trace_json=workflow_trace,
    )
    db.add(report)

    if project:
        project.workflow_stage = "Final Report"

    db.add(
        AgentActivity(
            user_id=current_user.id,
            project_id=project.id if project else None,
            agent_role="manager",
            action="Final Report Generated",
            stage="Final Report",
            summary=f"Elena Vance generated final performance report (Overall Score: {overall_score}/100).",
        )
    )
    db.commit()
    db.refresh(report)
    return report
