export interface User {
  id: number;
  full_name: string;
  email: string;
  role: 'student' | 'admin';
  track: string;
  avatar_color: string;
  created_at: string;
}

export interface Project {
  id: number;
  owner_id: number;
  title: string;
  client_name: string;
  requirement_text: string;
  acceptance_criteria: string;
  workflow_stage: string;
  status: string;
  deadline: string | null;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: number;
  project_id: number;
  assignee_id: number | null;
  title: string;
  description: string;
  status: 'todo' | 'in_progress' | 'in_review' | 'done';
  priority: 'low' | 'medium' | 'high';
  assigned_by_agent: string;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

export type AgentRole = 'manager' | 'client' | 'developer' | 'reviewer' | 'hr';

export interface AgentProfile {
  name: string;
  title: string;
  role: AgentRole;
  avatar_initials: string;
  accent: string;
  specialty: string;
  status?: string;
  last_action?: string;
  last_active_at?: string | null;
}

export interface Conversation {
  id: number;
  user_id: number;
  project_id: number | null;
  agent_role: AgentRole;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: number;
  conversation_id: number;
  sender_type: 'user' | 'agent';
  agent_role: AgentRole;
  content: string;
  attachment_file_id: number | null;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

export interface Submission {
  id: number;
  project_id: number;
  task_id: number | null;
  user_id: number;
  filename: string;
  language: string;
  code_content: string;
  notes: string;
  status: string;
  created_at: string;
}

export interface Review {
  id: number;
  submission_id: number;
  project_id: number;
  reviewer_agent: string;
  quality_score: number;
  correctness_score: number;
  security_score: number;
  overall_score: number;
  static_analysis_json: Record<string, unknown>;
  strengths: string;
  issues_found: string;
  recommendations: string;
  manager_decision: string;
  created_at: string;
}

export interface ReviewBundle {
  review: Review;
  submission: {
    id: number;
    filename: string;
    language: string;
    code_content: string;
    status: string;
    created_at: string;
  } | null;
  project_title: string;
}

export interface UploadedFileItem {
  id: number;
  user_id: number;
  project_id: number | null;
  original_filename: string;
  stored_filename: string;
  file_type: 'image' | 'pdf' | 'audio' | 'code';
  mime_type: string;
  file_size: number;
  public_url: string;
  ai_explanation: string;
  extracted_text: string;
  created_at: string;
}

export interface InterviewItem {
  id: number;
  user_id: number;
  role_target: string;
  topic: string;
  difficulty: string;
  status: 'in_progress' | 'completed';
  current_question_index: number;
  total_questions: number;
  transcript_json: Array<{
    question_number: number;
    question: string;
    answer: string | null;
    technical_score: number | null;
    communication_score: number | null;
    feedback: string | null;
  }>;
  communication_score: number;
  technical_score: number;
  overall_score: number;
  feedback_summary: string;
  created_at: string;
  completed_at: string | null;
}

export interface PerformanceReport {
  id: number;
  user_id: number;
  project_id: number | null;
  overall_score: number;
  code_quality_avg: number;
  task_completion_rate: number;
  interview_score_avg: number;
  manager_summary: string;
  strengths: string;
  improvement_areas: string;
  workflow_trace_json: Array<{
    stage: string;
    agent_role: string;
    status: string;
  }>;
  created_at: string;
}

export interface AgentActivity {
  id: number;
  user_id: number | null;
  project_id: number | null;
  agent_role: AgentRole;
  action: string;
  stage: string;
  summary: string;
  created_at: string;
}
