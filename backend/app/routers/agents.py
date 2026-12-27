from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    AgentActivity,
    Conversation,
    Message,
    Project,
    Review,
    Submission,
    Task,
    UploadedFile,
    User,
)
from app.schemas import (
    AgentActivityResponse,
    ChatRequest,
    ConversationResponse,
    MessageResponse,
    WorkflowRunRequest,
)
from app.security import get_current_user
from app.services.agents import AGENT_PROFILES, get_agent_profile
from app.services.gemini_service import (
    GeminiServiceError,
    analyze_multimodal_file,
    generate_text,
)
from app.services.langgraph_workflow import (
    run_final_report_workflow,
    run_intake_and_planning_workflow,
    run_review_and_decision_workflow,
)

router = APIRouter(prefix="/api/agents", tags=["AI Agents & Workflow"])


@router.get("/profiles")
def list_agent_profiles():
    return list(AGENT_PROFILES.values())


@router.get("/activities", response_model=list[AgentActivityResponse])
def list_activities(
    project_id: int | None = Query(default=None),
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(AgentActivity)
    if current_user.role != "admin":
        query = query.filter(AgentActivity.user_id == current_user.id)
    if project_id is not None:
        query = query.filter(AgentActivity.project_id == project_id)
    return query.order_by(AgentActivity.created_at.desc()).limit(limit).all()


@router.get("/conversations", response_model=list[ConversationResponse])
def list_conversations(
    agent_role: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Conversation).filter(Conversation.user_id == current_user.id)
    if agent_role:
        query = query.filter(Conversation.agent_role == agent_role)
    return query.order_by(Conversation.updated_at.desc()).all()


@router.get("/conversations/{conversation_id}/messages", response_model=list[MessageResponse])
def get_conversation_messages(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    if current_user.role != "admin" and conv.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied.")
    return (
        db.query(Message)
        .filter(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.asc())
        .all()
    )


@router.post("/chat")
def chat_with_agent(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = get_agent_profile(payload.agent_role)

    project_context = ""
    if payload.project_id:
        project = db.query(Project).filter(Project.id == payload.project_id).first()
        if not project:
            raise HTTPException(status_code=404, detail="Project not found.")
        if current_user.role != "admin" and project.owner_id != current_user.id:
            raise HTTPException(status_code=403, detail="Access denied to project.")
        tasks = db.query(Task).filter(Task.project_id == project.id).all()
        task_lines = "\n".join(f"- [{t.status}] {t.title} (priority: {t.priority})" for t in tasks)
        project_context = (
            f"\n\nActive Project Context:\n"
            f"Title: {project.title}\n"
            f"Client: {project.client_name}\n"
            f"Stage: {project.workflow_stage}\n"
            f"Requirement: {project.requirement_text}\n"
            f"Acceptance Criteria:\n{project.acceptance_criteria}\n"
            f"Tasks:\n{task_lines}"
        )

    attachment: UploadedFile | None = None
    if payload.attachment_file_id:
        attachment = db.query(UploadedFile).filter(UploadedFile.id == payload.attachment_file_id).first()
        if not attachment or (current_user.role != "admin" and attachment.user_id != current_user.id):
            raise HTTPException(status_code=404, detail="Attached file not found.")

    if payload.conversation_id:
        conv = db.query(Conversation).filter(Conversation.id == payload.conversation_id).first()
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        if conv.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Access denied to conversation.")
    else:
        title_snippet = payload.message.strip()[:60]
        conv = Conversation(
            user_id=current_user.id,
            project_id=payload.project_id,
            agent_role=payload.agent_role,
            title=f"{profile['name']}: {title_snippet}",
        )
        db.add(conv)
        db.flush()

    history_rows = (
        db.query(Message)
        .filter(Message.conversation_id == conv.id)
        .order_by(Message.created_at.asc())
        .all()
    )
    history = [{"sender_type": m.sender_type, "content": m.content} for m in history_rows]

    user_msg = Message(
        conversation_id=conv.id,
        sender_type="user",
        agent_role=payload.agent_role,
        content=payload.message.strip(),
        attachment_file_id=attachment.id if attachment else None,
        metadata_json={"attachment_name": attachment.original_filename} if attachment else {},
    )
    db.add(user_msg)
    db.flush()

    full_system_prompt = (
        f"{profile['system_prompt']}\n"
        f"You are speaking with student engineer {current_user.full_name} ({current_user.track})."
        f"{project_context}"
    )

    try:
        if attachment:
            reply_text = analyze_multimodal_file(
                file_path=attachment.storage_path,
                mime_type=attachment.mime_type,
                file_type=attachment.file_type,
                prompt=f"[{profile['title']} Persona] Respond as {profile['name']} to the user's message: {payload.message.strip()}",
                extracted_text=attachment.extracted_text,
            )
        else:
            reply_text = generate_text(
                system_prompt=full_system_prompt,
                user_prompt=payload.message.strip(),
                history=history,
            )
    except GeminiServiceError as exc:
        db.rollback()
        raise HTTPException(status_code=502, detail=str(exc))

    agent_msg = Message(
        conversation_id=conv.id,
        sender_type="agent",
        agent_role=payload.agent_role,
        content=reply_text,
        metadata_json={"agent_name": profile["name"], "agent_title": profile["title"]},
    )
    db.add(agent_msg)

    db.add(
        AgentActivity(
            user_id=current_user.id,
            project_id=payload.project_id,
            agent_role=payload.agent_role,
            action="Agent Consultation",
            stage="Developer Assistance" if payload.agent_role == "developer" else "Team Collaboration",
            summary=f"{profile['name']} ({profile['title']}) responded in conversation '{conv.title[:60]}'.",
        )
    )
    db.commit()
    db.refresh(conv)
    db.refresh(user_msg)
    db.refresh(agent_msg)

    return {
        "conversation": ConversationResponse.model_validate(conv),
        "user_message": MessageResponse.model_validate(user_msg),
        "agent_message": MessageResponse.model_validate(agent_msg),
    }


@router.post("/workflow/run")
def run_project_workflow(
    payload: WorkflowRunRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == payload.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    if current_user.role != "admin" and project.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied.")

    try:
        if payload.stage_action == "intake_and_plan":
            wf = run_intake_and_planning_workflow(
                project_title=project.title,
                client_name=project.client_name,
                requirement_text=project.requirement_text,
            )
            project.requirement_text = wf.get("raw_requirement", project.requirement_text)
            project.acceptance_criteria = wf.get("acceptance_criteria", project.acceptance_criteria)
            project.workflow_stage = "Student Development"
            for spec in wf.get("generated_tasks", []):
                db.add(
                    Task(
                        project_id=project.id,
                        assignee_id=current_user.id,
                        title=spec["title"],
                        description=spec.get("description", ""),
                        status="todo",
                        priority=spec.get("priority", "medium"),
                        assigned_by_agent="AI Manager",
                    )
                )
        elif payload.stage_action == "full_cycle_review":
            sub_q = db.query(Submission).filter(Submission.project_id == project.id)
            if payload.submission_id:
                sub_q = sub_q.filter(Submission.id == payload.submission_id)
            submission = sub_q.order_by(Submission.created_at.desc()).first()
            if not submission:
                raise HTTPException(status_code=400, detail="Submit code for this project before running review workflow.")

            wf = run_review_and_decision_workflow(
                project_title=project.title,
                acceptance_criteria=project.acceptance_criteria,
                filename=submission.filename,
                language=submission.language,
                code_content=submission.code_content,
            )
            ev = wf["reviewer_evaluation"]
            decision = wf["manager_decision"]
            submission.status = "approved" if "Approved" in decision else "changes_requested"
            project.workflow_stage = "Manager Decision"
            db.add(
                Review(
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
            )
        else:
            tasks = db.query(Task).filter(Task.project_id == project.id).all()
            reviews = db.query(Review).filter(Review.project_id == project.id).all()
            completed = sum(1 for t in tasks if t.status == "done")
            snapshot = {
                "total_tasks": len(tasks),
                "completed_tasks": completed,
                "avg_review_score": round(sum(r.overall_score for r in reviews) / len(reviews), 1) if reviews else 0.0,
            }
            wf = run_final_report_workflow(project.title, snapshot)
            project.workflow_stage = "Final Report"

        for step in wf.get("workflow_trace", []):
            db.add(
                AgentActivity(
                    user_id=current_user.id,
                    project_id=project.id,
                    agent_role=step.get("agent_role", "manager"),
                    action=step.get("stage", "LangGraph Step"),
                    stage=step.get("stage", "Workflow"),
                    summary=step.get("summary", ""),
                    details_json=step,
                )
            )
        db.commit()
        return {"status": "completed", "workflow_stage": project.workflow_stage, "trace": wf.get("workflow_trace", [])}
    except GeminiServiceError as exc:
        db.rollback()
        raise HTTPException(status_code=502, detail=str(exc))
