from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(30), default="student", nullable=False)  # student | admin
    track = Column(String(100), default="Full-Stack Engineering", nullable=False)
    avatar_color = Column(String(30), default="#4f46e5", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    projects = relationship("Project", back_populates="owner", cascade="all, delete-orphan")
    tasks = relationship("Task", back_populates="assignee")
    submissions = relationship("Submission", back_populates="user", cascade="all, delete-orphan")
    conversations = relationship("Conversation", back_populates="user", cascade="all, delete-orphan")
    interviews = relationship("Interview", back_populates="user", cascade="all, delete-orphan")
    performance_reports = relationship("PerformanceReport", back_populates="user", cascade="all, delete-orphan")
    uploaded_files = relationship("UploadedFile", back_populates="user", cascade="all, delete-orphan")


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    owner_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    client_name = Column(String(150), default="Apex Digital Client", nullable=False)
    requirement_text = Column(Text, nullable=False)
    acceptance_criteria = Column(Text, default="", nullable=False)
    workflow_stage = Column(String(80), default="Client Requirement", nullable=False)
    status = Column(String(40), default="active", nullable=False)  # active | in_review | completed
    deadline = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    owner = relationship("User", back_populates="projects")
    tasks = relationship("Task", back_populates="project", cascade="all, delete-orphan")
    submissions = relationship("Submission", back_populates="project", cascade="all, delete-orphan")
    reviews = relationship("Review", back_populates="project", cascade="all, delete-orphan")
    activities = relationship("AgentActivity", back_populates="project", cascade="all, delete-orphan")
    reports = relationship("PerformanceReport", back_populates="project", cascade="all, delete-orphan")


class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    assignee_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    title = Column(String(200), nullable=False)
    description = Column(Text, default="", nullable=False)
    status = Column(String(30), default="todo", nullable=False)  # todo | in_progress | in_review | done
    priority = Column(String(20), default="medium", nullable=False)  # low | medium | high
    assigned_by_agent = Column(String(50), default="AI Manager", nullable=False)
    due_date = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    project = relationship("Project", back_populates="tasks")
    assignee = relationship("User", back_populates="tasks")
    submissions = relationship("Submission", back_populates="task")


class UploadedFile(Base):
    __tablename__ = "uploaded_files"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="SET NULL"), nullable=True, index=True)
    original_filename = Column(String(255), nullable=False)
    stored_filename = Column(String(255), nullable=False, unique=True)
    file_type = Column(String(30), nullable=False)  # image | pdf | audio | code
    mime_type = Column(String(120), nullable=False)
    file_size = Column(Integer, nullable=False)
    storage_path = Column(String(500), nullable=False)
    public_url = Column(String(500), nullable=False)
    ai_explanation = Column(Text, default="", nullable=False)
    extracted_text = Column(Text, default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="uploaded_files")


class Submission(Base):
    __tablename__ = "submissions"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    filename = Column(String(200), default="main.py", nullable=False)
    language = Column(String(50), default="python", nullable=False)
    code_content = Column(Text, nullable=False)
    notes = Column(Text, default="", nullable=False)
    status = Column(String(40), default="submitted", nullable=False)  # submitted | reviewed | approved | changes_requested
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    project = relationship("Project", back_populates="submissions")
    task = relationship("Task", back_populates="submissions")
    user = relationship("User", back_populates="submissions")
    reviews = relationship("Review", back_populates="submission", cascade="all, delete-orphan")


class Review(Base):
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, index=True)
    submission_id = Column(Integer, ForeignKey("submissions.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    reviewer_agent = Column(String(60), default="AI Reviewer", nullable=False)
    quality_score = Column(Float, default=0.0, nullable=False)
    correctness_score = Column(Float, default=0.0, nullable=False)
    security_score = Column(Float, default=0.0, nullable=False)
    overall_score = Column(Float, default=0.0, nullable=False)
    static_analysis_json = Column(JSON, default=dict, nullable=False)
    strengths = Column(Text, default="", nullable=False)
    issues_found = Column(Text, default="", nullable=False)
    recommendations = Column(Text, default="", nullable=False)
    manager_decision = Column(String(60), default="Pending Manager Decision", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    submission = relationship("Submission", back_populates="reviews")
    project = relationship("Project", back_populates="reviews")


class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="SET NULL"), nullable=True, index=True)
    agent_role = Column(String(50), nullable=False)  # manager | client | developer | reviewer | hr
    title = Column(String(200), default="New Conversation", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="conversations")
    messages = relationship("Message", back_populates="conversation", cascade="all, delete-orphan")


class Message(Base):
    __tablename__ = "messages"

    id = Column(Integer, primary_key=True, index=True)
    conversation_id = Column(Integer, ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False, index=True)
    sender_type = Column(String(20), nullable=False)  # user | agent
    agent_role = Column(String(50), nullable=False)
    content = Column(Text, nullable=False)
    attachment_file_id = Column(Integer, ForeignKey("uploaded_files.id", ondelete="SET NULL"), nullable=True)
    metadata_json = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    conversation = relationship("Conversation", back_populates="messages")


class AgentActivity(Base):
    __tablename__ = "agent_activities"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=True, index=True)
    agent_role = Column(String(50), nullable=False)
    action = Column(String(120), nullable=False)
    stage = Column(String(80), nullable=False)
    summary = Column(Text, nullable=False)
    details_json = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    project = relationship("Project", back_populates="activities")


class Interview(Base):
    __tablename__ = "interviews"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role_target = Column(String(120), default="Software Engineer Intern", nullable=False)
    topic = Column(String(120), default="Full-Stack & Problem Solving", nullable=False)
    difficulty = Column(String(40), default="Intermediate", nullable=False)
    status = Column(String(30), default="in_progress", nullable=False)  # in_progress | completed
    current_question_index = Column(Integer, default=0, nullable=False)
    total_questions = Column(Integer, default=5, nullable=False)
    transcript_json = Column(JSON, default=list, nullable=False)
    communication_score = Column(Float, default=0.0, nullable=False)
    technical_score = Column(Float, default=0.0, nullable=False)
    overall_score = Column(Float, default=0.0, nullable=False)
    feedback_summary = Column(Text, default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    user = relationship("User", back_populates="interviews")


class PerformanceReport(Base):
    __tablename__ = "performance_reports"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="SET NULL"), nullable=True, index=True)
    overall_score = Column(Float, default=0.0, nullable=False)
    code_quality_avg = Column(Float, default=0.0, nullable=False)
    task_completion_rate = Column(Float, default=0.0, nullable=False)
    interview_score_avg = Column(Float, default=0.0, nullable=False)
    manager_summary = Column(Text, default="", nullable=False)
    strengths = Column(Text, default="", nullable=False)
    improvement_areas = Column(Text, default="", nullable=False)
    workflow_trace_json = Column(JSON, default=list, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="performance_reports")
    project = relationship("Project", back_populates="reports")
