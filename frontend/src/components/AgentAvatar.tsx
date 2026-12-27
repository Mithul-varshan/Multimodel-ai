import type { AgentRole } from '../types';

export const AGENT_META: Record<
  AgentRole,
  { name: string; title: string; initials: string; gradient: string; badge: string }
> = {
  manager: {
    name: 'Elena Vance',
    title: 'AI Manager',
    initials: 'EV',
    gradient: 'from-indigo-500 to-violet-600',
    badge: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-500/30',
  },
  client: {
    name: 'Marcus Sterling',
    title: 'AI Client',
    initials: 'MS',
    gradient: 'from-sky-500 to-cyan-600',
    badge: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30',
  },
  developer: {
    name: 'Aria Chen',
    title: 'AI Developer',
    initials: 'AC',
    gradient: 'from-emerald-500 to-teal-600',
    badge: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
  },
  reviewer: {
    name: 'Vikram Rao',
    title: 'AI Reviewer',
    initials: 'VR',
    gradient: 'from-amber-500 to-orange-600',
    badge: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
  },
  hr: {
    name: 'Sophia Bennett',
    title: 'AI HR',
    initials: 'SB',
    gradient: 'from-pink-500 to-rose-600',
    badge: 'bg-pink-500/15 text-pink-600 dark:text-pink-300 border-pink-500/30',
  },
};

export function AgentAvatar({
  role,
  size = 'md',
  online = true,
}: {
  role: AgentRole;
  size?: 'sm' | 'md' | 'lg';
  online?: boolean;
}) {
  const meta = AGENT_META[role] || AGENT_META.manager;
  const dims =
    size === 'sm' ? 'h-8 w-8 text-xs' : size === 'lg' ? 'h-14 w-14 text-lg' : 'h-10 w-10 text-sm';

  return (
    <div className="relative inline-flex shrink-0">
      <div
        className={`${dims} rounded-xl bg-gradient-to-br ${meta.gradient} text-white font-semibold flex items-center justify-center shadow-sm`}
      >
        {meta.initials}
      </div>
      {online && (
        <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
      )}
    </div>
  );
}
