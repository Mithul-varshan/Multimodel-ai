import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  ListTodo,
  MessageSquare,
  PlusCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, getApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AgentAvatar } from '../components/AgentAvatar';
import type { AgentActivity, AgentProfile } from '../types';

interface DashboardSummary {
  metrics: {
    total_projects: number;
    active_tasks: number;
    completed_tasks: number;
    pending_reviews: number;
    overall_score: number;
    avg_review_score: number;
    avg_interview_score: number;
    completion_rate: number;
  };
  task_breakdown: {
    todo: number;
    in_progress: number;
    in_review: number;
    done: number;
  };
  ai_employees: AgentProfile[];
  recent_activities: AgentActivity[];
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get<DashboardSummary>('/api/dashboard/summary');
        setData(res.data);
      } catch (err) {
        setError(getApiError(err, 'Failed to load dashboard metrics.'));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return <div className="text-sm text-slate-500 py-10">Loading dashboard data from PostgreSQL...</div>;
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-500">
        {error || 'No dashboard data available.'}
      </div>
    );
  }

  const { metrics, task_breakdown, ai_employees, recent_activities } = data;
  const chartData = [
    { name: 'To Do', count: task_breakdown.todo },
    { name: 'In Progress', count: task_breakdown.in_progress },
    { name: 'In Review', count: task_breakdown.in_review },
    { name: 'Done', count: task_breakdown.done },
  ];

  const statCards = [
    { label: 'Total Projects', value: metrics.total_projects, icon: Briefcase, color: 'text-indigo-500 bg-indigo-500/10' },
    { label: 'Active Tasks', value: metrics.active_tasks, icon: ListTodo, color: 'text-sky-500 bg-sky-500/10' },
    { label: 'Completed Tasks', value: metrics.completed_tasks, icon: CheckCircle2, color: 'text-emerald-500 bg-emerald-500/10' },
    { label: 'Pending Reviews', value: metrics.pending_reviews, icon: Clock, color: 'text-amber-500 bg-amber-500/10' },
    { label: 'Overall Score', value: `${metrics.overall_score}/100`, icon: Award, color: 'text-violet-500 bg-violet-500/10' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Welcome back, {user?.full_name}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live metrics, AI colleague status, and project progress synced with Supabase PostgreSQL.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/projects"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <PlusCircle className="h-4 w-4" />
            New AI Project
          </Link>
          <Link
            to="/chat"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <MessageSquare className="h-4 w-4" />
            Chat with Team
          </Link>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${card.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-2xl font-bold">{card.value}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Task chart */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold">Kanban Task Distribution</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Completion Rate: {metrics.completion_rate}% • Avg Code Review: {metrics.avg_review_score}/100
              </p>
            </div>
            <Link to="/tasks" className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
              Open Board →
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#6366f1" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AI Employees Status */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold">AI Employee Status</h2>
            <Link to="/office" className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
              Virtual Office →
            </Link>
          </div>
          <div className="space-y-3">
            {ai_employees.map((emp) => (
              <div
                key={emp.role}
                className="flex items-start gap-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3"
              >
                <AgentAvatar role={emp.role} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold truncate">{emp.name}</span>
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {emp.status}
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                    {emp.title}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {emp.last_action}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Activity className="h-4 w-4 text-indigo-500" />
          <h2 className="text-base font-semibold">Recent Workplace Activity</h2>
        </div>
        {recent_activities.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No agent activity yet. Create a project or chat with an AI employee to get started.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recent_activities.map((act) => (
              <div key={act.id} className="py-3 flex items-start gap-3">
                <AgentAvatar role={act.agent_role} size="sm" online={false} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      {act.stage}
                    </span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {new Date(act.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm text-slate-700 dark:text-slate-200">{act.summary}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
