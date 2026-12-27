-- SkillVerse AI PostgreSQL Schema (11 Tables)
-- Automatically initialized via SQLAlchemy on startup, or apply manually on Supabase PostgreSQL.

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL DEFAULT 'student',
    track VARCHAR(100) NOT NULL DEFAULT 'Full-Stack Engineering',
    avatar_color VARCHAR(30) NOT NULL DEFAULT '#4f46e5',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS projects (
    id SERIAL PRIMARY KEY,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    client_name VARCHAR(150) NOT NULL DEFAULT 'Apex Digital Client',
    requirement_text TEXT NOT NULL,
    acceptance_criteria TEXT NOT NULL DEFAULT '',
    workflow_stage VARCHAR(80) NOT NULL DEFAULT 'Client Requirement',
    status VARCHAR(40) NOT NULL DEFAULT 'active',
    deadline TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tasks (
    id SERIAL PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    assignee_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status VARCHAR(30) NOT NULL DEFAULT 'todo',
    priority VARCHAR(20) NOT NULL DEFAULT 'medium',
    assigned_by_agent VARCHAR(50) NOT NULL DEFAULT 'AI Manager',
    due_date TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS uploaded_files (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
    original_filename VARCHAR(255) NOT NULL,
    stored_filename VARCHAR(255) UNIQUE NOT NULL,
    file_type VARCHAR(30) NOT NULL,
    mime_type VARCHAR(120) NOT NULL,
    file_size INTEGER NOT NULL,
    storage_path VARCHAR(500) NOT NULL,
    public_url VARCHAR(500) NOT NULL,
    ai_explanation TEXT NOT NULL DEFAULT '',
    extracted_text TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS submissions (
    id SERIAL PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    filename VARCHAR(200) NOT NULL DEFAULT 'main.py',
    language VARCHAR(50) NOT NULL DEFAULT 'python',
    code_content TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    status VARCHAR(40) NOT NULL DEFAULT 'submitted',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    reviewer_agent VARCHAR(60) NOT NULL DEFAULT 'AI Reviewer',
    quality_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    correctness_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    security_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    overall_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    static_analysis_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    strengths TEXT NOT NULL DEFAULT '',
    issues_found TEXT NOT NULL DEFAULT '',
    recommendations TEXT NOT NULL DEFAULT '',
    manager_decision VARCHAR(60) NOT NULL DEFAULT 'Pending Manager Decision',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversations (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
    agent_role VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL DEFAULT 'New Conversation',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_type VARCHAR(20) NOT NULL,
    agent_role VARCHAR(50) NOT NULL,
    content TEXT NOT NULL,
    attachment_file_id INTEGER REFERENCES uploaded_files(id) ON DELETE SET NULL,
    metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS agent_activities (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
    agent_role VARCHAR(50) NOT NULL,
    action VARCHAR(120) NOT NULL,
    stage VARCHAR(80) NOT NULL,
    summary TEXT NOT NULL,
    details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS interviews (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_target VARCHAR(120) NOT NULL DEFAULT 'Software Engineer Intern',
    topic VARCHAR(120) NOT NULL DEFAULT 'Full-Stack & Problem Solving',
    difficulty VARCHAR(40) NOT NULL DEFAULT 'Intermediate',
    status VARCHAR(30) NOT NULL DEFAULT 'in_progress',
    current_question_index INTEGER NOT NULL DEFAULT 0,
    total_questions INTEGER NOT NULL DEFAULT 5,
    transcript_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    communication_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    technical_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    overall_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    feedback_summary TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS performance_reports (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
    overall_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    code_quality_avg DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    task_completion_rate DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    interview_score_avg DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    manager_summary TEXT NOT NULL DEFAULT '',
    strengths TEXT NOT NULL DEFAULT '',
    improvement_areas TEXT NOT NULL DEFAULT '',
    workflow_trace_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
