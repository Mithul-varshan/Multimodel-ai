import io
import uuid
from fastapi.testclient import TestClient

from main import app


def test_end_to_end_workplace_workflow():
    with TestClient(app) as client:
        # 1. Health check
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"
        assert r.json()["gemini_configured"] is True

        # 2. Register a fresh student user
        unique = uuid.uuid4().hex[:8]
        email_a = f"test_{unique}@skillverse.ai"
        reg_a = client.post(
            "/api/auth/register",
            json={
                "full_name": "Test Student A",
                "email": email_a,
                "password": "Password123!",
                "track": "Full-Stack & AI Engineering",
            },
        )
        assert reg_a.status_code == 201, reg_a.text
        token_a = reg_a.json()["access_token"]
        headers_a = {"Authorization": f"Bearer {token_a}"}

        # 3. Unauthenticated request blocked
        assert client.get("/api/dashboard/summary").status_code == 401

        # 4. Create project with LangGraph Client Requirement -> Manager Planning -> Task Creation
        proj_res = client.post(
            "/api/projects",
            headers=headers_a,
            json={
                "title": f"Unit Test Task Manager {unique}",
                "client_name": "Test Client Corp",
                "requirement_text": "Build a REST API and dashboard for tracking student lab assignments with deadlines and status alerts.",
                "run_agent_workflow": True,
            },
        )
        assert proj_res.status_code == 201, proj_res.text
        proj_data = proj_res.json()
        project_id = proj_data["project"]["id"]
        tasks = proj_data["tasks"]
        assert len(tasks) >= 2
        assert proj_data["project"]["acceptance_criteria"]

        # 5. Access control check: user B cannot access user A's project
        email_b = f"other_{unique}@skillverse.ai"
        reg_b = client.post(
            "/api/auth/register",
            json={
                "full_name": "Other User B",
                "email": email_b,
                "password": "Password123!",
            },
        )
        assert reg_b.status_code == 201
        headers_b = {"Authorization": f"Bearer {reg_b.json()['access_token']}"}
        assert client.get(f"/api/projects/{project_id}", headers=headers_b).status_code == 403

        # 6. Kanban task update
        first_task_id = tasks[0]["id"]
        patch_res = client.patch(
            f"/api/tasks/{first_task_id}",
            headers=headers_a,
            json={"status": "done"},
        )
        assert patch_res.status_code == 200
        assert patch_res.json()["status"] == "done"

        # 7. AI Developer assistance in workspace
        assist_res = client.post(
            "/api/workspace/assist",
            headers=headers_a,
            json={
                "project_id": project_id,
                "language": "python",
                "code_content": "def add(a, b):\n    return a + b\n",
                "question": "How can I add type hints and input validation?",
                "mode": "help",
            },
        )
        assert assist_res.status_code == 200, assist_res.text
        assert len(assist_res.json()["response"]) > 10

        # 8. Code submission + LangGraph Reviewer Evaluation -> Manager Decision
        second_task_id = tasks[1]["id"]
        sub_res = client.post(
            "/api/workspace/submissions",
            headers=headers_a,
            json={
                "project_id": project_id,
                "task_id": second_task_id,
                "filename": "assignment_tracker.py",
                "language": "python",
                "code_content": (
                    "def count_overdue(items: list[dict]) -> int:\n"
                    "    \"\"\"Return count of incomplete overdue items safely.\"\"\"\n"
                    "    if not isinstance(items, list):\n"
                    "        raise ValueError('items must be a list')\n"
                    "    return sum(1 for item in items if isinstance(item, dict) and not item.get('done') and item.get('overdue'))\n"
                ),
                "notes": "Initial submission with type validation",
                "request_review": True,
            },
        )
        assert sub_res.status_code == 201, sub_res.text
        review = sub_res.json()["review"]
        assert review is not None
        assert 0 <= review["overall_score"] <= 100
        assert review["manager_decision"] in {"Approved", "Approved with Minor Notes", "Changes Requested"}

        # 9. Multimodal upload & Gemini analysis
        sample_file = io.BytesIO(b"def hello():\n    return 'SkillVerse AI'\n")
        up_res = client.post(
            "/api/multimodal/upload",
            headers=headers_a,
            data={"project_id": str(project_id), "prompt": "Explain this Python file briefly.", "analyze": "true"},
            files={"file": ("sample.py", sample_file, "text/plain")},
        )
        assert up_res.status_code == 200, up_res.text
        assert up_res.json()["ai_explanation"]

        # 10. HR Interview start & 1 answer
        iv_start = client.post(
            "/api/interviews/start",
            headers=headers_a,
            json={
                "role_target": "Python Backend Intern",
                "topic": "FastAPI & Databases",
                "difficulty": "Beginner",
                "total_questions": 3,
            },
        )
        assert iv_start.status_code == 201, iv_start.text
        iv_id = iv_start.json()["id"]
        iv_ans = client.post(
            f"/api/interviews/{iv_id}/answer",
            headers=headers_a,
            json={"answer": "FastAPI uses Pydantic for request validation and SQLAlchemy for database ORM queries."},
        )
        assert iv_ans.status_code == 200, iv_ans.text
        assert iv_ans.json()["current_question_index"] == 2

        # 11. Final Performance Report via LangGraph
        rep_res = client.post(
            "/api/reports/generate",
            headers=headers_a,
            json={"project_id": project_id},
        )
        assert rep_res.status_code == 201, rep_res.text
        assert rep_res.json()["manager_summary"]

        # 12. Dashboard reflects PostgreSQL records
        dash_res = client.get("/api/dashboard/summary", headers=headers_a)
        assert dash_res.status_code == 200
        assert dash_res.json()["metrics"]["total_projects"] >= 1
        assert dash_res.json()["metrics"]["completed_tasks"] >= 1

        # Clean up test project created by test user
        del_res = client.delete(f"/api/projects/{project_id}", headers=headers_a)
        assert del_res.status_code == 204
