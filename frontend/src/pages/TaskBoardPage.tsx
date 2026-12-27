import { useEffect, useState } from 'react';
import { Calendar, Plus } from 'lucide-react';
import { api, getApiError } from '../lib/api';
import type { Project, Task } from '../types';

const COLUMNS: Array<{ key: Task['status']; label: string; badge: string }> = [
  { key: 'todo', label: 'To Do', badge: 'bg-slate-500/15 text-slate-600 dark:text-slate-300' },
  { key: 'in_progress', label: 'In Progress', badge: 'bg-sky-500/15 text-sky-600 dark:text-sky-300' },
  { key: 'in_review', label: 'In Review', badge: 'bg-amber-500/15 text-amber-600 dark:text-amber-300' },
  { key: 'done', label: 'Done', badge: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' },
];

export function TaskBoardPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState<number | 'all'>('all');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPriority, setNewPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [newProjectId, setNewProjectId] = useState<number | ''>('');
  const [error, setError] = useState('');

  const loadAll = async () => {
    try {
      const [projRes, taskRes] = await Promise.all([
        api.get<Project[]>('/api/projects'),
        api.get<Task[]>(projectId === 'all' ? '/api/tasks' : `/api/tasks?project_id=${projectId}`),
      ]);
      setProjects(projRes.data);
      setTasks(taskRes.data);
      if (projRes.data.length > 0 && !newProjectId) {
        setNewProjectId(projRes.data[0].id);
      }
    } catch (err) {
      setError(getApiError(err));
    }
  };

  useEffect(() => {
    loadAll();
  }, [projectId]);

  const moveTask = async (taskId: number, status: Task['status']) => {
    try {
      const res = await api.patch<Task>(`/api/tasks/${taskId}`, { status });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? res.data : t)));
    } catch (err) {
      setError(getApiError(err));
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectId) return;
    try {
      const res = await api.post<Task>('/api/tasks', {
        project_id: newProjectId,
        title: newTitle,
        description: newDesc,
        priority: newPriority,
      });
      setTasks((prev) => [res.data, ...prev]);
      setNewTitle('');
      setNewDesc('');
      setShowAdd(false);
    } catch (err) {
      setError(getApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Kanban Task Board</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track manager-assigned sprint tasks across To Do, In Progress, In Review, and Done.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          <button
            onClick={() => setShowAdd(true)}
            disabled={projects.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add Task
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-500">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {COLUMNS.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col.key);
          return (
            <div
              key={col.key}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/60 p-4 flex flex-col min-h-[420px]"
            >
              <div className="flex items-center justify-between mb-3">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${col.badge}`}>
                  {col.label}
                </span>
                <span className="text-xs font-bold text-slate-400">{colTasks.length}</span>
              </div>

              <div className="space-y-3 flex-1">
                {colTasks.map((task) => (
                  <div
                    key={task.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                          task.priority === 'high'
                            ? 'bg-rose-500/15 text-rose-500'
                            : task.priority === 'medium'
                            ? 'bg-amber-500/15 text-amber-500'
                            : 'bg-slate-500/15 text-slate-500'
                        }`}
                      >
                        {task.priority}
                      </span>
                      <span className="text-[10px] text-slate-400">{task.assigned_by_agent}</span>
                    </div>

                    <h3 className="text-sm font-semibold leading-snug">{task.title}</h3>
                    {task.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {task.description}
                      </p>
                    )}

                    {task.due_date && (
                      <div className="flex items-center gap-1 text-[11px] text-slate-400">
                        <Calendar className="h-3 w-3" />
                        Due {new Date(task.due_date).toLocaleDateString()}
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                      <select
                        value={task.status}
                        onChange={(e) => moveTask(task.id, e.target.value as Task['status'])}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs"
                      >
                        {COLUMNS.map((c) => (
                          <option key={c.key} value={c.key}>
                            Move to: {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h2 className="text-lg font-bold mb-4">Create Task</h2>
            <form onSubmit={handleCreateTask} className="space-y-3">
              <select
                required
                value={newProjectId}
                onChange={(e) => setNewProjectId(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Task title"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
              <textarea
                rows={3}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Description"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as 'low' | 'medium' | 'high')}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
