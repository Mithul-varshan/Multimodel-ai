import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, GitBranch, MessageSquare, Play, Sparkles } from 'lucide-react';
import { api, getApiError } from '../lib/api';
import { AgentAvatar } from '../components/AgentAvatar';
import type { AgentActivity, AgentProfile, Project } from '../types';

const PIPELINE_STAGES = [
  'Client Requirement',
  'Manager Planning',
  'Task Creation',
  'Student Development',
  'Developer Assistance',
  'Code Submission',
  'Reviewer Evaluation',
  'Manager Decision',
  'Final Report',
];

export function VirtualOfficePage() {
  const [employees, setEmployees] = useState<AgentProfile[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | ''>('');
  const [activities, setActivities] = useState<AgentActivity[]>([]);
  const [running, setRunning] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const loadOffice = async () => {
    try {
      const [dashRes, projRes] = await Promise.all([
        api.get('/api/dashboard/summary'),
        api.get<Project[]>('/api/projects'),
      ]);
      setEmployees(dashRes.data.ai_employees || []);
      setActivities(dashRes.data.recent_activities || []);
      setProjects(projRes.data);
      if (projRes.data.length > 0 && !selectedProjectId) {
        setSelectedProjectId(projRes.data[0].id);
      }
    } catch (err) {
      setError(getApiError(err, 'Failed to load Virtual Office.'));
    }
  };

  useEffect(() => {
    loadOffice();
  }, []);

  const selectedProject = projects.find((p) => p.id === selectedProjectId);
  const activeStageIndex = selectedProject
    ? Math.max(0, PIPELINE_STAGES.indexOf(selectedProject.workflow_stage))
    : 0;

  const triggerLangGraph = async (action: 'intake_and_plan' | 'full_cycle_review' | 'generate_final_report') => {
    if (!selectedProjectId) return;
    setRunning(true);
    setError('');
    setStatusMsg('');
    try {
      const res = await api.post('/api/agents/workflow/run', {
        project_id: selectedProjectId,
        stage_action: action,
      });
      setStatusMsg(`LangGraph advanced project to stage: ${res.data.workflow_stage}`);
      await loadOffice();
    } catch (err) {
      setError(getApiError(err, 'Failed to execute LangGraph workflow.'));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Virtual IT Office</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Meet your five specialized AI teammates and watch the LangGraph multi-agent workflow collaborate in real time.
          </p>
        </div>
        <Link
          to="/chat"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          <MessageSquare className="h-4 w-4" />
          Open Team Chat
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-500">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}

      {/* LangGraph Pipeline Board */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-indigo-500" />
            <div>
              <h2 className="text-base font-semibold">LangGraph Orchestration Pipeline</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Structured state transitions persisted to PostgreSQL
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(Number(e.target.value))}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium"
            >
              {projects.length === 0 && <option value="">No projects yet</option>}
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <button
              disabled={!selectedProjectId || running}
              onClick={() => triggerLangGraph('intake_and_plan')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              {running ? 'Running...' : 'Re-Run Planning'}
            </button>
            <button
              disabled={!selectedProjectId || running}
              onClick={() => triggerLangGraph('full_cycle_review')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-600 dark:text-amber-300 hover:bg-amber-500/20 disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Run Review & Decision
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-9 gap-2 pt-2">
          {PIPELINE_STAGES.map((stage, idx) => {
            const done = idx < activeStageIndex;
            const current = idx === activeStageIndex;
            return (
              <div
                key={stage}
                className={`rounded-xl border p-3 text-xs transition-all ${
                  current
                    ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/40'
                    : done
                    ? 'border-emerald-500/30 bg-emerald-500/5'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-[10px] text-slate-400">0{idx + 1}</span>
                  {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
                  {current && <span className="h-2 w-2 rounded-full bg-indigo-500 animate-pulse" />}
                </div>
                <div className="font-semibold leading-snug">{stage}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Office Desks (5 AI Employees) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {employees.map((emp) => (
          <div
            key={emp.role}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <AgentAvatar role={emp.role} size="lg" />
                  <div>
                    <h3 className="font-bold text-base">{emp.name}</h3>
                    <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      {emp.title}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {emp.status || 'Online'}
                </span>
              </div>

              <div className="mt-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Specialty
                </div>
                <p className="mt-1 text-xs text-slate-700 dark:text-slate-200">{emp.specialty}</p>
              </div>

              <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Latest log: </span>
                {emp.last_action}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <Link
                to={`/chat?agent=${emp.role}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Talk to {emp.name.split(' ')[0]}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              {emp.role === 'developer' && (
                <Link to="/workspace" className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
                  Open IDE →
                </Link>
              )}
              {emp.role === 'hr' && (
                <Link to="/interview" className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
                  Mock Interview →
                </Link>
              )}
              {emp.role === 'reviewer' && (
                <Link to="/reviews" className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
                  Reviews →
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Live Company Feed */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h2 className="text-base font-semibold mb-3">Company Activity Log</h2>
        <div className="space-y-2.5">
          {activities.slice(0, 8).map((act) => (
            <div key={act.id} className="flex items-center gap-3 text-xs py-1.5">
              <AgentAvatar role={act.agent_role} size="sm" online={false} />
              <span className="font-semibold text-indigo-600 dark:text-indigo-400 shrink-0">
                [{act.stage}]
              </span>
              <span className="text-slate-700 dark:text-slate-200 flex-1">{act.summary}</span>
              <span className="text-slate-400 shrink-0">
                {new Date(act.created_at).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
