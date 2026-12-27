from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AgentActivity, Interview, User
from app.schemas import InterviewAnswerRequest, InterviewResponse, InterviewStartRequest
from app.security import get_current_user
from app.services.agents import AGENT_PROFILES
from app.services.gemini_service import GeminiServiceError, generate_json

router = APIRouter(prefix="/api/interviews", tags=["HR Interviews"])


@router.get("", response_model=list[InterviewResponse])
def list_interviews(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Interview)
    if current_user.role != "admin":
        query = query.filter(Interview.user_id == current_user.id)
    return query.order_by(Interview.created_at.desc()).all()


@router.post("/start", response_model=InterviewResponse, status_code=status.HTTP_201_CREATED)
def start_interview(
    payload: InterviewStartRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    prompt = (
        f"Candidate Name: {current_user.full_name}\n"
        f"Target Role: {payload.role_target}\n"
        f"Topic Focus: {payload.topic}\n"
        f"Difficulty: {payload.difficulty}\n\n"
        "Ask the FIRST interview question (Question 1). Keep it clear, realistic, and focused on engineering reasoning. "
        "Return JSON with:\n"
        '- "question": the interview question text (string)'
    )
    try:
        res = generate_json(AGENT_PROFILES["hr"]["system_prompt"], prompt, temperature=0.5)
    except GeminiServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    first_q = str(res.get("question") or f"Walk me through how you would architect a core feature for a {payload.role_target} role.")

    interview = Interview(
        user_id=current_user.id,
        role_target=payload.role_target.strip(),
        topic=payload.topic.strip(),
        difficulty=payload.difficulty,
        status="in_progress",
        current_question_index=1,
        total_questions=payload.total_questions,
        transcript_json=[
            {
                "question_number": 1,
                "question": first_q,
                "answer": None,
                "technical_score": None,
                "communication_score": None,
                "feedback": None,
            }
        ],
    )
    db.add(interview)
    db.add(
        AgentActivity(
            user_id=current_user.id,
            agent_role="hr",
            action="Interview Started",
            stage="HR Interview",
            summary=f"Sophia Bennett (AI HR) started a {payload.difficulty} interview for {payload.role_target}.",
        )
    )
    db.commit()
    db.refresh(interview)
    return interview


@router.post("/{interview_id}/answer", response_model=InterviewResponse)
def submit_interview_answer(
    interview_id: int,
    payload: InterviewAnswerRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    interview = db.query(Interview).filter(Interview.id == interview_id).first()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    if current_user.role != "admin" and interview.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied.")
    if interview.status == "completed":
        raise HTTPException(status_code=400, detail="This interview is already completed.")

    transcript = list(interview.transcript_json or [])
    if not transcript:
        raise HTTPException(status_code=400, detail="Interview has no active question.")

    current_item = dict(transcript[-1])
    current_q = current_item.get("question", "")
    q_num = int(current_item.get("question_number", len(transcript)))
    is_last = q_num >= interview.total_questions

    asked_questions = [t.get("question", "") for t in transcript]
    prompt = (
        f"Role: {interview.role_target} | Topic: {interview.topic} | Difficulty: {interview.difficulty}\n"
        f"Question #{q_num} of {interview.total_questions}: {current_q}\n"
        f"Candidate Answer: {payload.answer.strip()}\n"
        f"Previously asked questions: {asked_questions}\n\n"
        "Evaluate the candidate's answer fairly and concisely. Return JSON with:\n"
        '- "technical_score": number 0-100\n'
        '- "communication_score": number 0-100\n'
        '- "feedback": 1-2 sentences of constructive evaluation\n'
        + (
            '- "final_summary": 2-3 sentences summarizing overall interview performance and key growth advice'
            if is_last
            else f'- "next_question": Question #{q_num + 1} (a fresh technical or scenario question building naturally on the interview)'
        )
    )

    try:
        res = generate_json(AGENT_PROFILES["hr"]["system_prompt"], prompt, temperature=0.4)
    except GeminiServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    def _score(val, fallback=75.0) -> float:
        try:
            return round(max(0.0, min(100.0, float(val))), 1)
        except Exception:
            return fallback

    tech = _score(res.get("technical_score"), 78.0)
    comm = _score(res.get("communication_score"), 80.0)
    feedback = str(res.get("feedback") or "Solid answer covering the core concept.")

    current_item["answer"] = payload.answer.strip()
    current_item["technical_score"] = tech
    current_item["communication_score"] = comm
    current_item["feedback"] = feedback
    transcript[-1] = current_item

    tech_scores = [float(item["technical_score"]) for item in transcript if item.get("technical_score") is not None]
    comm_scores = [float(item["communication_score"]) for item in transcript if item.get("communication_score") is not None]
    avg_tech = round(sum(tech_scores) / len(tech_scores), 1) if tech_scores else 0.0
    avg_comm = round(sum(comm_scores) / len(comm_scores), 1) if comm_scores else 0.0
    avg_overall = round((avg_tech + avg_comm) / 2.0, 1)

    interview.technical_score = avg_tech
    interview.communication_score = avg_comm
    interview.overall_score = avg_overall

    if is_last:
        interview.status = "completed"
        interview.completed_at = datetime.now(timezone.utc)
        interview.feedback_summary = str(
            res.get("final_summary")
            or f"Completed {interview.total_questions} questions with an overall score of {avg_overall}/100."
        )
        db.add(
            AgentActivity(
                user_id=current_user.id,
                agent_role="hr",
                action="Interview Completed",
                stage="HR Interview",
                summary=f"Sophia Bennett finalized {interview.role_target} mock interview with {avg_overall}/100.",
            )
        )
    else:
        next_q = str(res.get("next_question") or "Describe a challenging bug you resolved and how you verified the fix.")
        transcript.append({
            "question_number": q_num + 1,
            "question": next_q,
            "answer": None,
            "technical_score": None,
            "communication_score": None,
            "feedback": None,
        })
        interview.current_question_index = q_num + 1

    interview.transcript_json = transcript
    db.commit()
    db.refresh(interview)
    return interview
