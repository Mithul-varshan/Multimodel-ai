from typing import Any, TypedDict
from langgraph.graph import END, START, StateGraph

from app.services.agents import AGENT_PROFILES
from app.services.gemini_service import generate_json
from app.services.static_analyzer import analyze_code_statically


class WorkplaceWorkflowState(TypedDict, total=False):
    mode: str  # "intake_and_plan" | "review_and_decide" | "final_report"
    project_title: str
    client_name: str
    raw_requirement: str
    acceptance_criteria: str
    manager_plan: str
    generated_tasks: list[dict[str, Any]]
    submission_filename: str
    submission_language: str
    submission_code: str
    static_analysis: dict[str, Any]
    reviewer_evaluation: dict[str, Any]
    manager_decision: str
    metrics_snapshot: dict[str, Any]
    final_report: dict[str, Any]
    workflow_trace: list[dict[str, Any]]


def _append_trace(state: WorkplaceWorkflowState, agent_role: str, stage: str, summary: str) -> list[dict[str, Any]]:
    trace = list(state.get("workflow_trace") or [])
    trace.append({
        "agent_role": agent_role,
        "agent_name": AGENT_PROFILES[agent_role]["name"],
        "stage": stage,
        "summary": summary,
    })
    return trace


# Node 1: Client Requirement
def client_requirement_node(state: WorkplaceWorkflowState) -> WorkplaceWorkflowState:
    prompt = (
        f"Project Title: {state.get('project_title', '')}\n"
        f"Client Name: {state.get('client_name', 'Client')}\n"
        f"Initial Requirement:\n{state.get('raw_requirement', '')}\n\n"
        "Return JSON with keys:\n"
        '- "refined_requirement": clear, concise business & functional specification (string)\n'
        '- "acceptance_criteria": bulleted list formatted as a single markdown string of 4-6 testable acceptance criteria'
    )
    result = generate_json(AGENT_PROFILES["client"]["system_prompt"], prompt)
    refined = result.get("refined_requirement") or state.get("raw_requirement", "")
    criteria = result.get("acceptance_criteria") or "- Core user workflow implemented\n- Input validation and error handling included"
    return {
        "raw_requirement": refined,
        "acceptance_criteria": criteria,
        "workflow_trace": _append_trace(
            state,
            "client",
            "Client Requirement",
            "Clarified project scope and established testable acceptance criteria.",
        ),
    }


# Node 2: Manager Planning & Task Creation
def manager_planning_node(state: WorkplaceWorkflowState) -> WorkplaceWorkflowState:
    prompt = (
        f"Project Title: {state.get('project_title', '')}\n"
        f"Client Requirement:\n{state.get('raw_requirement', '')}\n"
        f"Acceptance Criteria:\n{state.get('acceptance_criteria', '')}\n\n"
        "Break this project into 4 to 5 realistic student engineering tasks. Return JSON with keys:\n"
        '- "manager_plan": concise sprint kickoff note (string)\n'
        '- "tasks": array of objects, each with {"title": string, "description": string, "priority": "low"|"medium"|"high", "due_days": integer (2..14)}'
    )
    result = generate_json(AGENT_PROFILES["manager"]["system_prompt"], prompt)
    tasks = result.get("tasks") or []
    cleaned_tasks = []
    for t in tasks[:6]:
        if isinstance(t, dict) and t.get("title"):
            prio = str(t.get("priority", "medium")).lower()
            if prio not in {"low", "medium", "high"}:
                prio = "medium"
            cleaned_tasks.append({
                "title": str(t["title"])[:190],
                "description": str(t.get("description", "")),
                "priority": prio,
                "due_days": int(t.get("due_days", 5)) if str(t.get("due_days", "")).isdigit() else 5,
            })
    if not cleaned_tasks:
        cleaned_tasks = [
            {
                "title": "Design system architecture and data models",
                "description": "Define schema, API routes, and module boundaries.",
                "priority": "high",
                "due_days": 3,
            },
            {
                "title": "Implement core application feature",
                "description": "Build the primary feature satisfying client acceptance criteria.",
                "priority": "high",
                "due_days": 6,
            },
            {
                "title": "Add validation, error handling, and unit tests",
                "description": "Verify edge cases and submit code for AI Reviewer evaluation.",
                "priority": "medium",
                "due_days": 9,
            },
        ]

    plan = result.get("manager_plan") or "Sprint initialized with prioritized engineering tasks."
    trace = _append_trace(state, "manager", "Manager Planning", plan)
    trace.append({
        "agent_role": "manager",
        "agent_name": AGENT_PROFILES["manager"]["name"],
        "stage": "Task Creation",
        "summary": f"Created {len(cleaned_tasks)} structured engineering tasks on the Kanban board.",
    })
    return {
        "manager_plan": plan,
        "generated_tasks": cleaned_tasks,
        "workflow_trace": trace,
    }


# Node 3: Reviewer Evaluation (Static Analysis + Gemini LLM Review)
def reviewer_evaluation_node(state: WorkplaceWorkflowState) -> WorkplaceWorkflowState:
    code = state.get("submission_code", "")
    language = state.get("submission_language", "python")
    filename = state.get("submission_filename", "main.py")

    static_info = analyze_code_statically(code, language)
    prompt = (
        f"Project: {state.get('project_title', '')}\n"
        f"Acceptance Criteria:\n{state.get('acceptance_criteria', '')}\n"
        f"Filename: {filename} ({language})\n"
        f"Static Analysis Metrics: {static_info}\n\n"
        f"Submitted Code:\n```{language}\n{code[:12000]}\n```\n\n"
        "Evaluate the submission and return JSON with keys:\n"
        '- "quality_score": float (0-100)\n'
        '- "correctness_score": float (0-100)\n'
        '- "security_score": float (0-100)\n'
        '- "overall_score": float (0-100)\n'
        '- "strengths": string summarizing what is well implemented\n'
        '- "issues_found": string detailing bugs, edge cases, or security concerns\n'
        '- "recommendations": string with specific refactoring or improvement steps'
    )
    eval_json = generate_json(AGENT_PROFILES["reviewer"]["system_prompt"], prompt)

    def _clamp(val: Any, fallback: float) -> float:
        try:
            num = float(val)
            return round(max(0.0, min(100.0, num)), 1)
        except Exception:
            return fallback

    q = _clamp(eval_json.get("quality_score"), static_info["heuristic_score"])
    c = _clamp(eval_json.get("correctness_score"), static_info["heuristic_score"])
    s = _clamp(eval_json.get("security_score"), 85.0 if not static_info["security_warnings"] else 62.0)
    overall = _clamp(eval_json.get("overall_score"), round((q + c + s) / 3.0, 1))

    evaluation = {
        "quality_score": q,
        "correctness_score": c,
        "security_score": s,
        "overall_score": overall,
        "strengths": str(eval_json.get("strengths", "Readable structure and clear intent.")),
        "issues_found": str(eval_json.get("issues_found", "No critical blocking defects identified.")),
        "recommendations": str(eval_json.get("recommendations", "Add comprehensive unit tests and docstrings.")),
    }

    return {
        "static_analysis": static_info,
        "reviewer_evaluation": evaluation,
        "workflow_trace": _append_trace(
            state,
            "reviewer",
            "Reviewer Evaluation",
            f"Completed static + AI review on {filename} with score {overall}/100.",
        ),
    }


# Node 4: Manager Decision
def manager_decision_node(state: WorkplaceWorkflowState) -> WorkplaceWorkflowState:
    evaluation = state.get("reviewer_evaluation") or {}
    overall = float(evaluation.get("overall_score", 0))
    prompt = (
        f"Project: {state.get('project_title', '')}\n"
        f"Reviewer Overall Score: {overall}/100\n"
        f"Reviewer Issues: {evaluation.get('issues_found', '')}\n"
        f"Reviewer Recommendations: {evaluation.get('recommendations', '')}\n\n"
        "Make an engineering manager release decision. Return JSON with:\n"
        '- "decision": one of "Approved", "Approved with Minor Notes", or "Changes Requested"\n'
        '- "rationale": 1-2 sentence manager explanation'
    )
    res = generate_json(AGENT_PROFILES["manager"]["system_prompt"], prompt)
    decision = str(res.get("decision", ""))
    if decision not in {"Approved", "Approved with Minor Notes", "Changes Requested"}:
        decision = "Approved" if overall >= 75 else "Changes Requested"
    rationale = str(res.get("rationale", f"Manager decision based on {overall}/100 review score."))

    return {
        "manager_decision": decision,
        "workflow_trace": _append_trace(
            state,
            "manager",
            "Manager Decision",
            f"Decision: {decision}. {rationale}",
        ),
    }


# Node 5: Final Report
def final_report_node(state: WorkplaceWorkflowState) -> WorkplaceWorkflowState:
    snap = state.get("metrics_snapshot") or {}
    prompt = (
        f"Project: {state.get('project_title', 'Portfolio Performance')}\n"
        f"Metrics Snapshot: {snap}\n\n"
        "Generate an executive student engineering performance report. Return JSON with:\n"
        '- "manager_summary": 2-4 sentence executive evaluation of project execution, code quality, and readiness\n'
        '- "strengths": concise bullet points as a single string\n'
        '- "improvement_areas": concise bullet points as a single string'
    )
    res = generate_json(AGENT_PROFILES["manager"]["system_prompt"], prompt)
    report = {
        "manager_summary": str(res.get("manager_summary", "Strong execution across development tasks and reviews.")),
        "strengths": str(res.get("strengths", "- Consistent task delivery\n- Clean code structure")),
        "improvement_areas": str(res.get("improvement_areas", "- Expand edge-case test coverage\n- Practice system design articulation")),
    }
    return {
        "final_report": report,
        "workflow_trace": _append_trace(
            state,
            "manager",
            "Final Report",
            "Generated executive performance report based on tasks, code reviews, and HR interviews.",
        ),
    }


def _route_entry(state: WorkplaceWorkflowState) -> str:
    mode = state.get("mode", "intake_and_plan")
    if mode == "review_and_decide":
        return "reviewer_evaluation"
    if mode == "final_report":
        return "final_report"
    return "client_requirement"


def build_workplace_graph():
    graph = StateGraph(WorkplaceWorkflowState)
    graph.add_node("client_requirement", client_requirement_node)
    graph.add_node("manager_planning", manager_planning_node)
    graph.add_node("reviewer_evaluation", reviewer_evaluation_node)
    graph.add_node("manager_decision", manager_decision_node)
    graph.add_node("final_report", final_report_node)

    graph.add_conditional_edges(
        START,
        _route_entry,
        {
            "client_requirement": "client_requirement",
            "reviewer_evaluation": "reviewer_evaluation",
            "final_report": "final_report",
        },
    )
    graph.add_edge("client_requirement", "manager_planning")
    graph.add_edge("manager_planning", END)
    graph.add_edge("reviewer_evaluation", "manager_decision")
    graph.add_edge("manager_decision", END)
    graph.add_edge("final_report", END)

    return graph.compile()


workplace_graph = build_workplace_graph()


def run_intake_and_planning_workflow(
    project_title: str,
    client_name: str,
    requirement_text: str,
) -> WorkplaceWorkflowState:
    return workplace_graph.invoke({
        "mode": "intake_and_plan",
        "project_title": project_title,
        "client_name": client_name,
        "raw_requirement": requirement_text,
        "workflow_trace": [],
    })


def run_review_and_decision_workflow(
    project_title: str,
    acceptance_criteria: str,
    filename: str,
    language: str,
    code_content: str,
) -> WorkplaceWorkflowState:
    return workplace_graph.invoke({
        "mode": "review_and_decide",
        "project_title": project_title,
        "acceptance_criteria": acceptance_criteria,
        "submission_filename": filename,
        "submission_language": language,
        "submission_code": code_content,
        "workflow_trace": [],
    })


def run_final_report_workflow(
    project_title: str,
    metrics_snapshot: dict[str, Any],
) -> WorkplaceWorkflowState:
    return workplace_graph.invoke({
        "mode": "final_report",
        "project_title": project_title,
        "metrics_snapshot": metrics_snapshot,
        "workflow_trace": [],
    })
