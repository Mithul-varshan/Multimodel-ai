from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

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
from app.security import hash_password


def seed_initial_data(db: Session) -> None:
    existing = db.query(User).first()
    if existing:
        return

    now = datetime.now(timezone.utc)

    student = User(
        full_name="Alex Rivera",
        email="alex.student@skillverse.ai",
        password_hash=hash_password("Student@123"),
        role="student",
        track="Full-Stack & AI Engineering",
        avatar_color="#4f46e5",
    )
    admin = User(
        full_name="Dr. Maya Lin",
        email="admin@skillverse.ai",
        password_hash=hash_password("Admin@123"),
        role="admin",
        track="Program Director",
        avatar_color="#0ea5e9",
    )
    db.add_all([student, admin])
    db.flush()

    project = Project(
        owner_id=student.id,
        title="Smart Campus Attendance & Analytics Portal",
        client_name="Greenfield University IT",
        requirement_text=(
            "Build a web portal where faculty can create class sessions, record attendance via CSV or manual check-in, "
            "and view weekly attendance trends with automated low-attendance alerts."
        ),
        acceptance_criteria=(
            "- Faculty can create and manage course sessions with date and time\n"
            "- Attendance records validate student IDs and prevent duplicate check-ins\n"
            "- Analytics endpoint computes per-student attendance percentage\n"
            "- Students below 75% attendance are flagged in the summary report"
        ),
        workflow_stage="Reviewer Evaluation",
        status="active",
        deadline=now + timedelta(days=10),
    )
    db.add(project)
    db.flush()

    tasks = [
        Task(
            project_id=project.id,
            assignee_id=student.id,
            title="Design PostgreSQL schema for courses and attendance",
            description="Create normalized tables for courses, sessions, and attendance records with foreign keys.",
            status="done",
            priority="high",
            assigned_by_agent="AI Manager",
            due_date=now + timedelta(days=2),
        ),
        Task(
            project_id=project.id,
            assignee_id=student.id,
            title="Implement attendance percentage & low-attendance alert logic",
            description="Write clean Python service functions to compute student attendance percentages and flag <75%.",
            status="in_review",
            priority="high",
            assigned_by_agent="AI Manager",
            due_date=now + timedelta(days=4),
        ),
        Task(
            project_id=project.id,
            assignee_id=student.id,
            title="Build CSV bulk attendance parser with validation",
            description="Parse uploaded CSV rosters, sanitize inputs, and return structured row-level validation errors.",
            status="in_progress",
            priority="medium",
            assigned_by_agent="AI Manager",
            due_date=now + timedelta(days=7),
        ),
        Task(
            project_id=project.id,
            assignee_id=student.id,
            title="Create unit tests for attendance edge cases",
            description="Verify duplicate check-ins, empty rosters, and boundary 75% threshold cases.",
            status="todo",
            priority="medium",
            assigned_by_agent="AI Manager",
            due_date=now + timedelta(days=9),
        ),
    ]
    db.add_all(tasks)
    db.flush()

    sample_code = '''def calculate_attendance_summary(records: list[dict]) -> dict:
    """Compute attendance percentage and flag students below 75%."""
    if not records:
        return {"students": [], "flagged_count": 0}

    summary = {}
    for entry in records:
        sid = entry.get("student_id")
        if not sid:
            continue
        bucket = summary.setdefault(sid, {"present": 0, "total": 0})
        bucket["total"] += 1
        if entry.get("status") == "present":
            bucket["present"] += 1

    results = []
    flagged = 0
    for sid, counts in summary.items():
        pct = round((counts["present"] / counts["total"]) * 100, 1)
        at_risk = pct < 75.0
        if at_risk:
            flagged += 1
        results.append({
            "student_id": sid,
            "attendance_pct": pct,
            "at_risk": at_risk,
        })

    return {"students": results, "flagged_count": flagged}
'''

    submission = Submission(
        project_id=project.id,
        task_id=tasks[1].id,
        user_id=student.id,
        filename="attendance_service.py",
        language="python",
        code_content=sample_code,
        notes="Implemented attendance summary function with 75% alert threshold.",
        status="approved",
    )
    db.add(submission)
    db.flush()

    review = Review(
        submission_id=submission.id,
        project_id=project.id,
        reviewer_agent="AI Reviewer",
        quality_score=88.0,
        correctness_score=90.0,
        security_score=92.0,
        overall_score=90.0,
        static_analysis_json={
            "language": "python",
            "line_count": 29,
            "functions_count": 1,
            "syntax_valid": True,
            "security_warnings": [],
            "heuristic_score": 90.0,
        },
        strengths="Clean function signature with type hints, docstring, empty-input guard, and clear threshold calculation.",
        issues_found="No input validation for unexpected non-dict items inside records or duplicate session entries.",
        recommendations="Add deduplication by (student_id, session_id) and raise a clear ValueError for malformed records.",
        manager_decision="Approved",
    )
    db.add(review)

    interview = Interview(
        user_id=student.id,
        role_target="Full-Stack Software Engineer",
        topic="Python Backend & REST API Design",
        difficulty="Intermediate",
        status="completed",
        current_question_index=3,
        total_questions=3,
        transcript_json=[
            {
                "question_number": 1,
                "question": "How do you design idempotent REST endpoints and prevent duplicate record creation?",
                "answer": "I use unique database constraints, proper HTTP status codes like 409 Conflict, and idempotency keys for retries.",
                "technical_score": 86,
                "communication_score": 88,
                "feedback": "Clear, concise explanation highlighting both database constraints and HTTP semantics.",
            },
            {
                "question_number": 2,
                "question": "What strategies help prevent SQL injection and broken access control in FastAPI?",
                "answer": "Always use ORM parameterized queries via SQLAlchemy, validate inputs with Pydantic, and verify user ownership from JWT claims.",
                "technical_score": 90,
                "communication_score": 87,
                "feedback": "Strong security fundamentals covering ORM parameterization and per-resource authorization.",
            },
            {
                "question_number": 3,
                "question": "How would you debug a slow API endpoint in production?",
                "answer": "Check query plans and missing indexes first, inspect N+1 queries, measure serialization overhead, and add targeted caching.",
                "technical_score": 85,
                "communication_score": 86,
                "feedback": "Logical troubleshooting progression from database profiling to application-level bottlenecks.",
            },
        ],
        communication_score=87.0,
        technical_score=87.0,
        overall_score=87.0,
        feedback_summary="Strong backend engineering fundamentals and clear structured communication. Continue deepening distributed systems trade-offs.",
        completed_at=now - timedelta(hours=3),
    )
    db.add(interview)

    activities = [
        AgentActivity(
            user_id=student.id,
            project_id=project.id,
            agent_role="client",
            action="Requirement Intake",
            stage="Client Requirement",
            summary="Marcus Sterling (AI Client) submitted specification & 4 acceptance criteria for Smart Campus Attendance Portal.",
        ),
        AgentActivity(
            user_id=student.id,
            project_id=project.id,
            agent_role="manager",
            action="Sprint Planning",
            stage="Task Creation",
            summary="Elena Vance (AI Manager) broke down the project into 4 prioritized Kanban tasks with deadlines.",
        ),
        AgentActivity(
            user_id=student.id,
            project_id=project.id,
            agent_role="developer",
            action="Technical Mentoring",
            stage="Developer Assistance",
            summary="Aria Chen (AI Developer) assisted on dictionary aggregation patterns for attendance percentages.",
        ),
        AgentActivity(
            user_id=student.id,
            project_id=project.id,
            agent_role="reviewer",
            action="Code Evaluation",
            stage="Reviewer Evaluation",
            summary="Vikram Rao (AI Reviewer) scored attendance_service.py at 90.0/100.",
        ),
        AgentActivity(
            user_id=student.id,
            project_id=project.id,
            agent_role="manager",
            action="Release Decision",
            stage="Manager Decision",
            summary="Elena Vance (AI Manager) marked attendance_service.py as Approved.",
        ),
    ]
    db.add_all(activities)

    report = PerformanceReport(
        user_id=student.id,
        project_id=project.id,
        overall_score=82.5,
        code_quality_avg=90.0,
        task_completion_rate=50.0,
        interview_score_avg=87.0,
        manager_summary="Alex Rivera demonstrates strong code quality (90/100) and solid interview performance (87/100) on the Smart Campus Attendance Portal.",
        strengths="- Clean, well-documented Python functions\n- Strong API security awareness\n- Proactive progress on high-priority tasks",
        improvement_areas="- Complete remaining CSV parser and unit test tasks\n- Add duplicate-session edge-case checks",
        workflow_trace_json=[
            {"stage": "Client Requirement", "agent_role": "client", "status": "completed"},
            {"stage": "Manager Planning", "agent_role": "manager", "status": "completed"},
            {"stage": "Task Creation", "agent_role": "manager", "status": "completed"},
            {"stage": "Student Development", "agent_role": "developer", "status": "in_progress"},
            {"stage": "Reviewer Evaluation", "agent_role": "reviewer", "status": "completed"},
            {"stage": "Manager Decision", "agent_role": "manager", "status": "completed"},
        ],
    )
    db.add(report)
    db.commit()
