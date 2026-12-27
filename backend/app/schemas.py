from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# --- Auth ---
class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    track: str = Field(default="Full-Stack Engineering", max_length=100)
    role: Literal["student", "admin"] = "student"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    role: str
    track: str
    avatar_color: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# --- Projects & Tasks ---
class ProjectCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    client_name: str = Field(default="Apex Digital Client", max_length=150)
    requirement_text: str = Field(min_length=10)
    deadline: datetime | None = None
    run_agent_workflow: bool = True


class ProjectResponse(BaseModel):
    id: int
    owner_id: int
    title: str
    client_name: str
    requirement_text: str
    acceptance_criteria: str
    workflow_stage: str
    status: str
    deadline: datetime | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TaskCreate(BaseModel):
    project_id: int
    title: str = Field(min_length=2, max_length=200)
    description: str = ""
    priority: Literal["low", "medium", "high"] = "medium"
    status: Literal["todo", "in_progress", "in_review", "done"] = "todo"
    due_date: datetime | None = None


class TaskUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    status: Literal["todo", "in_progress", "in_review", "done"] | None = None
    priority: Literal["low", "medium", "high"] | None = None
    due_date: datetime | None = None


class TaskResponse(BaseModel):
    id: int
    project_id: int
    assignee_id: int | None
    title: str
    description: str
    status: str
    priority: str
    assigned_by_agent: str
    due_date: datetime | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --- Agents & Chat ---
AgentRoleLiteral = Literal["manager", "client", "developer", "reviewer", "hr"]


class ChatRequest(BaseModel):
    agent_role: AgentRoleLiteral
    message: str = Field(min_length=1)
    conversation_id: int | None = None
    project_id: int | None = None
    attachment_file_id: int | None = None


class MessageResponse(BaseModel):
    id: int
    conversation_id: int
    sender_type: str
    agent_role: str
    content: str
    attachment_file_id: int | None
    metadata_json: dict[str, Any]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ConversationResponse(BaseModel):
    id: int
    user_id: int
    project_id: int | None
    agent_role: str
    title: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class WorkflowRunRequest(BaseModel):
    project_id: int
    stage_action: Literal["intake_and_plan", "full_cycle_review", "generate_final_report"] = "intake_and_plan"
    submission_id: int | None = None


# --- Workspace & Submissions ---
class SubmissionCreate(BaseModel):
    project_id: int
    task_id: int | None = None
    filename: str = Field(default="main.py", max_length=200)
    language: str = Field(default="python", max_length=50)
    code_content: str = Field(min_length=1)
    notes: str = ""
    request_review: bool = False


class SubmissionResponse(BaseModel):
    id: int
    project_id: int
    task_id: int | None
    user_id: int
    filename: str
    language: str
    code_content: str
    notes: str
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DeveloperAssistRequest(BaseModel):
    project_id: int | None = None
    language: str = "python"
    code_content: str = ""
    question: str = Field(min_length=1)
    mode: Literal["help", "debug", "explain", "optimize"] = "help"


class ReviewResponse(BaseModel):
    id: int
    submission_id: int
    project_id: int
    reviewer_agent: str
    quality_score: float
    correctness_score: float
    security_score: float
    overall_score: float
    static_analysis_json: dict[str, Any]
    strengths: str
    issues_found: str
    recommendations: str
    manager_decision: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --- Interviews ---
class InterviewStartRequest(BaseModel):
    role_target: str = Field(default="Full-Stack Software Engineer", max_length=120)
    topic: str = Field(default="Python, React, APIs & System Design", max_length=120)
    difficulty: Literal["Beginner", "Intermediate", "Advanced"] = "Intermediate"
    total_questions: int = Field(default=5, ge=3, le=8)


class InterviewAnswerRequest(BaseModel):
    answer: str = Field(min_length=1)


class InterviewResponse(BaseModel):
    id: int
    user_id: int
    role_target: str
    topic: str
    difficulty: str
    status: str
    current_question_index: int
    total_questions: int
    transcript_json: list[dict[str, Any]]
    communication_score: float
    technical_score: float
    overall_score: float
    feedback_summary: str
    created_at: datetime
    completed_at: datetime | None

    model_config = ConfigDict(from_attributes=True)


# --- Multimodal Files ---
class UploadedFileResponse(BaseModel):
    id: int
    user_id: int
    project_id: int | None
    original_filename: str
    stored_filename: str
    file_type: str
    mime_type: str
    file_size: int
    public_url: str
    ai_explanation: str
    extracted_text: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --- Performance Reports ---
class ReportGenerateRequest(BaseModel):
    project_id: int | None = None


class PerformanceReportResponse(BaseModel):
    id: int
    user_id: int
    project_id: int | None
    overall_score: float
    code_quality_avg: float
    task_completion_rate: float
    interview_score_avg: float
    manager_summary: str
    strengths: str
    improvement_areas: str
    workflow_trace_json: list[dict[str, Any]]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AgentActivityResponse(BaseModel):
    id: int
    user_id: int | None
    project_id: int | None
    agent_role: str
    action: str
    stage: str
    summary: str
    details_json: dict[str, Any]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
