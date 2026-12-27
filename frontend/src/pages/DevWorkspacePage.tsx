import { useEffect, useState } from 'react';
import Editor from '@monaco-editor/react';
import { Bot, CheckCircle2, Code2, Save, Send, Sparkles } from 'lucide-react';
import { api, getApiError } from '../lib/api';
import { useTheme } from '../context/ThemeContext';
import type { Project, Review, Submission, Task } from '../types';

const STARTER_SNIPPETS: Record<string, { filename: string; code: string }> = {
  python: {
    filename: 'solution.py',
    code: `def process_tasks(tasks: list[dict]) -> dict:\n    """Summarize task completion metrics cleanly."""\n    total = len(tasks)\n    completed = sum(1 for t in tasks if t.get("status") == "done")\n    rate = round((completed / total) * 100, 1) if total else 0.0\n    return {"total": total, "completed": completed, "completion_rate": rate}\n`,
  },
  typescript: {
    filename: 'solution.ts',
    code: `export interface TaskSummary {\n  total: number;\n  completed: number;\n  completionRate: number;\n}\n\nexport function summarizeTasks(tasks: Array<{ status: string }>): TaskSummary {\n  const total = tasks.length;\n  const completed = tasks.filter((t) => t.status === 'done').length;\n  const completionRate = total ? Math.round((completed / total) * 1000) / 10 : 0;\n  return { total, completed, completionRate };\n}\n`,
  },
  javascript: {
    filename: 'solution.js',
    code: `function summarizeTasks(tasks) {\n  if (!Array.isArray(tasks) || tasks.length === 0) {\n    return { total: 0, completed: 0, rate: 0 };\n  }\n  const completed = tasks.filter((t) => t.status === 'done').length;\n  return { total: tasks.length, completed, rate: Math.round((completed / tasks.length) * 100) };\n}\n`,
  },
  sql: {
    filename: 'analytics.sql',
    code: `SELECT project_id, COUNT(*) AS total_tasks,\n       SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) AS done_tasks\nFROM tasks\nGROUP BY project_id;\n`,
  },
  java: {
    filename: 'Solution.java',
    code: `public class Solution {\n    public static double completionRate(int completed, int total) {\n        if (total <= 0) return 0.0;\n        return Math.round((completed * 1000.0) / total) / 10.0;\n    }\n}\n`,
  },
};

export function DevWorkspacePage() {
  const { theme } = useTheme();
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);

  const [projectId, setProjectId] = useState<number | ''>('');
  const [taskId, setTaskId] = useState<number | ''>('');
  const [language, setLanguage] = useState('python');
  const [filename, setFilename] = useState(STARTER_SNIPPETS.python.filename);
  const [code, setCode] = useState(STARTER_SNIPPETS.python.code);
  const [notes, setNotes] = useState('');

  const [assistMode, setAssistMode] = useState<'help' | 'debug' | 'explain' | 'optimize'>('help');
  const [assistQuestion, setAssistQuestion] = useState('');
  const [assistReply, setAssistReply] = useState('');
  const [assisting, setAssisting] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [latestReview, setLatestReview] = useState<Review | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    async function init() {
      try {
        const [projRes, subRes] = await Promise.all([
          api.get<Project[]>('/api/projects'),
          api.get<Submission[]>('/api/workspace/submissions'),
        ]);
        setProjects(projRes.data);
        setSubmissions(subRes.data);
        if (projRes.data.length > 0) setProjectId(projRes.data[0].id);
      } catch (err) {
        setError(getApiError(err));
      }
    }
    init();
  }, []);

  useEffect(() => {
    if (!projectId) {
      setTasks([]);
      return;
    }
    api
      .get<Task[]>(`/api/tasks?project_id=${projectId}`)
      .then((res) => setTasks(res.data))
      .catch(() => setTasks([]));
  }, [projectId]);

  const handleLanguageChange = (lang: string) => {
    setLanguage(lang);
    const preset = STARTER_SNIPPETS[lang];
    if (preset) {
      setFilename(preset.filename);
      setCode(preset.code);
    }
  };

  const handleSaveOrSubmit = async (requestReview: boolean) => {
    if (!projectId) {
      setError('Select or create a project before submitting code.');
      return;
    }
    setSubmitting(true);
    setError('');
    setStatusMsg('');
    setLatestReview(null);
    try {
      const res = await api.post('/api/workspace/submissions', {
        project_id: projectId,
        task_id: taskId || null,
        filename,
        language,
        code_content: code,
        notes,
        request_review: requestReview,
      });
      setSubmissions((prev) => [res.data.submission, ...prev]);
      if (res.data.review) {
        setLatestReview(res.data.review);
        setStatusMsg(
          `Reviewed by Vikram Rao (${res.data.review.overall_score}/100) — Manager Decision: ${res.data.review.manager_decision}`
        );
      } else {
        setStatusMsg(`Saved '${filename}' to PostgreSQL.`);
      }
    } catch (err) {
      setError(getApiError(err, 'Failed to submit code.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAskDeveloper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assistQuestion.trim()) return;
    setAssisting(true);
    setError('');
    try {
      const res = await api.post('/api/workspace/assist', {
        project_id: projectId || null,
        language,
        code_content: code,
        question: assistQuestion.trim(),
        mode: assistMode,
      });
      setAssistReply(res.data.response);
    } catch (err) {
      setError(getApiError(err, 'AI Developer could not respond.'));
    } finally {
      setAssisting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Developer Workspace</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Write code in Monaco Editor, pair with Aria Chen (AI Developer), and submit to Vikram Rao (AI Reviewer).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            disabled={submitting || !projectId}
            onClick={() => handleSaveOrSubmit(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" /> Save Draft
          </button>
          <button
            disabled={submitting || !projectId}
            onClick={() => handleSaveOrSubmit(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {submitting ? 'Running LangGraph Review...' : 'Submit & Request AI Review'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-500">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {statusMsg}
        </div>
      )}

      {/* Config toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">Project</label>
          <select
            value={projectId}
            onChange={(e) => setProjectId(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
          >
            {projects.length === 0 && <option value="">No projects found</option>}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">Linked Task</label>
          <select
            value={taskId}
            onChange={(e) => setTaskId(e.target.value ? Number(e.target.value) : '')}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
          >
            <option value="">Optional Task</option>
            {tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">Language</label>
          <select
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
          >
            <option value="python">Python</option>
            <option value="typescript">TypeScript</option>
            <option value="javascript">JavaScript</option>
            <option value="java">Java</option>
            <option value="sql">SQL</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">Filename</label>
          <input
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Main split: Monaco + AI Developer */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <Code2 className="h-4 w-4 text-indigo-500" />
              {filename}
            </div>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Submission notes (optional)..."
              className="w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs"
            />
          </div>
          <div className="h-[460px]">
            <Editor
              height="100%"
              language={language}
              value={code}
              onChange={(val) => setCode(val || '')}
              theme={theme === 'dark' ? 'vs-dark' : 'light'}
              options={{
                minimap: { enabled: false },
                fontSize: 13,
                automaticLayout: true,
                scrollBeyondLastLine: false,
                padding: { top: 12 },
              }}
            />
          </div>
        </div>

        {/* AI Developer Panel */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col h-[508px]">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <Bot className="h-5 w-5 text-emerald-500" />
            <div>
              <h2 className="text-sm font-bold">Aria Chen — AI Developer</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Real-time pair programming & debugging
              </p>
            </div>
          </div>

          <div className="flex gap-1.5 py-2.5">
            {(['help', 'debug', 'explain', 'optimize'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setAssistMode(m)}
                className={`flex-1 rounded-lg py-1 text-[11px] font-semibold capitalize cursor-pointer ${
                  assistMode === m
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-200">
            {assisting
              ? 'Aria Chen is inspecting your code...'
              : assistReply || 'Ask Aria to explain a concept, debug an issue, or suggest cleaner patterns for the code in your editor.'}
          </div>

          <form onSubmit={handleAskDeveloper} className="mt-3 flex gap-2">
            <input
              value={assistQuestion}
              onChange={(e) => setAssistQuestion(e.target.value)}
              placeholder={`Ask Aria to ${assistMode}...`}
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={assisting || !assistQuestion.trim()}
              className="rounded-xl bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </div>

      {/* Instant Review Result if just submitted */}
      {latestReview && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-sm">
              Latest AI Reviewer Evaluation — Score: {latestReview.overall_score}/100
            </h3>
            <span className="rounded-full bg-indigo-600 px-3 py-0.5 text-xs font-semibold text-white">
              Manager Decision: {latestReview.manager_decision}
            </span>
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-200">
            <strong>Strengths:</strong> {latestReview.strengths}
          </p>
          <p className="text-xs text-slate-700 dark:text-slate-200">
            <strong>Issues:</strong> {latestReview.issues_found}
          </p>
          <p className="text-xs text-slate-700 dark:text-slate-200">
            <strong>Recommendations:</strong> {latestReview.recommendations}
          </p>
        </div>
      )}

      {/* Recent Submissions */}
      {submissions.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-bold mb-3">Saved Submissions (Click to load in editor)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {submissions.slice(0, 6).map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  setFilename(s.filename);
                  setLanguage(s.language);
                  setCode(s.code_content);
                }}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 p-3 hover:border-indigo-500 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{s.filename}</span>
                  <span className="uppercase text-[10px] text-indigo-500">{s.status}</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {s.language} • {new Date(s.created_at).toLocaleString()}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
