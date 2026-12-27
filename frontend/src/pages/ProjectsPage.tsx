import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Calendar, CheckSquare, Plus, Sparkles, Trash2 } from 'lucide-react';
import { api, getApiError } from '../lib/api';
import type { Project, Task } from '../types';

export function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [showModal, setShowModal] = useState(false);

  const [title, setTitle] = useState('');
  const [clientName, setClientName] = useState('NovaTech Enterprise');
  const [requirementText, setRequirementText] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const loadProjects = async () => {
    try {
      const res = await api.get<Project[]>('/api/projects');
      setProjects(res.data);
      if (res.data.length > 0 && !selectedId) {
        setSelectedId(res.data[0].id);
      }
    } catch (err) {
      setError(getApiError(err));
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setTasks([]);
      return;
    }
    api
      .get<Task[]>(`/api/tasks?project_id=${selectedId}`)
      .then((res) => setTasks(res.data))
      .catch(() => setTasks([]));
  }, [selectedId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      const res = await api.post('/api/projects', {
        title,
        client_name: clientName,
        requirement_text: requirementText,
        run_agent_workflow: true,
      });
      const created: Project = res.data.project;
      setProjects((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setTasks(res.data.tasks || []);
      setTitle('');
      setRequirementText('');
      setShowModal(false);
    } catch (err) {
      setError(getApiError(err, 'Failed to create project with AI workflow.'));
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/api/projects/${id}`);
      const remaining = projects.filter((p) => p.id !== id);
      setProjects(remaining);
      setSelectedId(remaining[0]?.id ?? null);
    } catch (err) {
      setError(getApiError(err));
    }
  };

  const activeProject = projects.find((p) => p.id === selectedId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Project Management</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            AI Client defines acceptance criteria and AI Manager generates sprint tasks via LangGraph.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New AI Client Project
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-500">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Project list */}
        <div className="space-y-3">
          {projects.map((p) => (
            <div
              key={p.id}
              onClick={() => setSelectedId(p.id)}
              className={`rounded-2xl border p-4 cursor-pointer transition-all ${
                selectedId === p.id
                  ? 'border-indigo-500 bg-indigo-500/5 dark:bg-indigo-500/10'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-indigo-500 shrink-0" />
                  <h3 className="font-semibold text-sm">{p.title}</h3>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(p.id);
                  }}
                  className="text-slate-400 hover:text-rose-500 p-1"
                  title="Delete project"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{p.client_name}</p>
              <div className="mt-3 flex items-center justify-between text-[11px]">
                <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 font-semibold text-indigo-600 dark:text-indigo-300">
                  {p.workflow_stage}
                </span>
                {p.deadline && (
                  <span className="flex items-center gap-1 text-slate-400">
                    <Calendar className="h-3 w-3" />
                    {new Date(p.deadline).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Project detail */}
        <div className="lg:col-span-2">
          {activeProject ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-xl font-bold">{activeProject.title}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Client: {activeProject.client_name} • Stage: {activeProject.workflow_stage}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link
                    to="/tasks"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Kanban Board
                  </Link>
                  <Link
                    to="/workspace"
                    className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    Open Workspace
                  </Link>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Client Requirement Specification
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {activeProject.requirement_text}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Acceptance Criteria (AI Client)
                </h3>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 text-sm whitespace-pre-wrap text-slate-700 dark:text-slate-200">
                  {activeProject.acceptance_criteria || 'Pending AI Client acceptance criteria.'}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <CheckSquare className="h-3.5 w-3.5" />
                    Assigned Tasks ({tasks.length})
                  </h3>
                </div>
                <div className="space-y-2">
                  {tasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3"
                    >
                      <div>
                        <div className="text-sm font-medium">{t.title}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {t.description}
                        </div>
                      </div>
                      <span className="ml-3 shrink-0 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold uppercase">
                        {t.status.replace('_', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500">
              Select or create a project to view requirements and tasks.
            </div>
          )}
        </div>
      </div>

      {/* Create Project Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="h-5 w-5 text-indigo-500" />
              <h2 className="text-lg font-bold">Launch Project with LangGraph Agents</h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              AI Client will refine your specification and acceptance criteria, then AI Manager will generate Kanban tasks automatically.
            </p>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Project Title</label>
                <input
                  required
                  minLength={3}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Smart Expense Tracker API"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Client Organization</label>
                <input
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Client Requirement Brief</label>
                <textarea
                  required
                  minLength={10}
                  rows={4}
                  value={requirementText}
                  onChange={(e) => setRequirementText(e.target.value)}
                  placeholder="Describe the features, users, and goals..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60 cursor-pointer"
                >
                  {creating ? 'AI Agents Planning...' : 'Create & Run Agents'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
