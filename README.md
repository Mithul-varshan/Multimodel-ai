# SkillVerse AI — Virtual Workplace Using Agentic & Multimodal AI

SkillVerse AI is a functional virtual IT company prototype where students work like real software engineers and collaborate with five specialized AI colleagues powered by **Google Gemini** and **LangGraph**, backed by **FastAPI**, **Supabase PostgreSQL**, and a **React + TypeScript + Tailwind CSS + Monaco Editor** frontend.

---

## 1. Key Features & Pages

### 12 Implemented Pages
1. **Landing Page** (`/`) — Platform overview, 5 AI employee roster, and 9-stage LangGraph pipeline.
2. **Login & Registration** (`/login`, `/register`) — JWT authentication, bcrypt password hashing, role support (`student` / `admin`), and quick demo credentials.
3. **Student Dashboard** (`/dashboard`) — Live PostgreSQL metrics (Total Projects, Active Tasks, Completed Tasks, Pending Reviews, Overall Score), Kanban task chart, AI employee statuses, and recent activity feed.
4. **Virtual Office** (`/office`) — Interactive company floor showing the 5 AI colleagues, live LangGraph pipeline progress, and workflow execution controls.
5. **AI Employee Chat** (`/chat`) — Multi-thread conversations with any of the 5 AI agents, project context injection, file attachments, and browser voice input.
6. **Project Management** (`/projects`) — View client requirements, acceptance criteria, deadlines, and create new projects using LangGraph (`Client Requirement → Manager Planning → Task Creation`).
7. **Task Board** (`/tasks`) — Kanban board (`To Do`, `In Progress`, `In Review`, `Done`) with priorities, deadlines, and instant PostgreSQL persistence.
8. **Developer Workspace** (`/workspace`) — Embedded Monaco Editor with multi-language support, draft saving, AI Developer (`Aria Chen`) pair-programming modes (`Help`, `Debug`, `Explain`, `Optimize`), and one-click submission to AI Reviewer.
9. **Code Review Dashboard** (`/reviews`) — Static code diagnostics + Gemini LLM evaluation scores (Quality, Correctness, Security, Overall), strengths, issues, recommendations, and AI Manager release decisions.
10. **Multimodal AI Workspace** (`/multimodal`) — Upload and preview Images, PDFs, Code files, and Audio; live microphone recording + Gemini transcription; and Gemini multimodal explanations.
11. **HR Interview** (`/interview`) — Interactive one-by-one mock interview with AI HR (`Sophia Bennett`), per-question technical and communication scoring, voice input support, and final scorecard.
12. **Performance Report** (`/reports`) — Executive evaluation charts, overall score breakdown, LangGraph workflow trace, manager summary, strengths, and growth areas.

---

## 2. Five Specialized AI Agents & LangGraph Workflow

| Agent | Persona | Role |
|---|---|---|
| **AI Manager** | Elena Vance | Sprint planning, task breakdown, deadlines, release decisions, final reports |
| **AI Client** | Marcus Sterling | Requirement clarification, acceptance criteria, multimodal document intake |
| **AI Developer** | Aria Chen | Coding mentorship, debugging, architecture & optimization tips |
| **AI Reviewer** | Vikram Rao | Static analysis + LLM evaluation across quality, correctness, and security |
| **AI HR** | Sophia Bennett | Step-by-step mock interviews, technical & communication scoring |

**Coordinated LangGraph Pipeline (`backend/app/services/langgraph_workflow.py`):**
`Client Requirement → Manager Planning → Task Creation → Student Development → Developer Assistance → Code Submission → Reviewer Evaluation → Manager Decision → Final Report`

---

## 3. PostgreSQL Database Schema (11 Tables)

Defined in [backend/app/models.py](backend/app/models.py) and [backend/schema.sql](backend/schema.sql):
- `users`
- `projects`
- `tasks`
- `submissions`
- `reviews`
- `conversations`
- `messages`
- `agent_activities`
- `interviews`
- `performance_reports`
- `uploaded_files`

Tables are automatically initialized on FastAPI startup via SQLAlchemy (`Base.metadata.create_all`) and seeded with realistic demo data if empty.

---

## 4. Environment Setup

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and fill in your credentials (never commit `.env`):
```env
DATABASE_URL=postgresql+pg8000://postgres:YOUR_DATABASE_PASSWORD@db.nzurhcbmlsaqhqulrtgg.supabase.co:5432/postgres
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=gemini-3.5-flash-lite
JWT_SECRET=your-random-secret
JWT_ALGORITHM=HS256
JWT_EXPIRE_MINUTES=1440
UPLOAD_DIR=uploads
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:
```env
VITE_API_URL=http://localhost:8000
```

---

## 5. Running Locally

### Terminal 1 — Start Backend (FastAPI)
```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```
API docs are automatically served at:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

### Terminal 2 — Start Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 6. Main API Endpoints

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- **Dashboard:** `GET /api/dashboard/summary`
- **Projects:** `GET /api/projects`, `POST /api/projects`, `GET /api/projects/{id}`, `DELETE /api/projects/{id}`
- **Tasks:** `GET /api/tasks`, `POST /api/tasks`, `PATCH /api/tasks/{id}`, `DELETE /api/tasks/{id}`
- **Agents & LangGraph:** `GET /api/agents/profiles`, `GET /api/agents/activities`, `GET /api/agents/conversations`, `POST /api/agents/chat`, `POST /api/agents/workflow/run`
- **Multimodal AI:** `GET /api/multimodal/files`, `POST /api/multimodal/upload`, `POST /api/multimodal/analyze/{file_id}`, `POST /api/multimodal/transcribe`
- **Workspace & Reviews:** `GET /api/workspace/submissions`, `POST /api/workspace/submissions`, `POST /api/workspace/assist`, `GET /api/reviews`, `POST /api/reviews/evaluate/{submission_id}`
- **HR Interview:** `GET /api/interviews`, `POST /api/interviews/start`, `POST /api/interviews/{id}/answer`
- **Performance Reports:** `GET /api/reports`, `POST /api/reports/generate`

---

## 7. Demonstration Walkthrough

1. Open `http://localhost:5173` and click **Enter Virtual Office**.
2. On `/login`, click **Demo Student** (`alex.student@skillverse.ai` / `Student@123`) and **Sign In** (or register a new account).
3. Inspect live PostgreSQL metrics on the **Dashboard**.
4. Visit **Projects** → click **New AI Client Project** → enter a prompt (e.g., *"Smart Library Seat Booking App"*) → watch **AI Client** generate acceptance criteria and **AI Manager** create Kanban tasks via LangGraph.
5. Open **Task Board** and move a task across columns.
6. Open **Dev Workspace** → write or edit code in **Monaco Editor** → ask **Aria Chen (AI Developer)** for help → click **Submit & Request AI Review** to trigger **AI Reviewer + AI Manager** evaluation.
7. Visit **Code Reviews** to see quality/correctness/security scores and static diagnostics.
8. Visit **Multimodal AI** → upload an architecture diagram image, requirement PDF, or record a voice note for Gemini analysis/transcription.
9. Visit **HR Interview** → start a mock interview and answer questions one by one to receive scores and feedback.
10. Visit **Performance Report** → click **Generate LangGraph Report** for a full executive summary and charts.
