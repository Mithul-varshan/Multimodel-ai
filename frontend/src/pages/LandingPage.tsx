import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Briefcase,
  Code2,
  FileSearch,
  GitBranch,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { AGENT_META, AgentAvatar } from '../components/AgentAvatar';
import type { AgentRole } from '../types';

const WORKFLOW_STEPS = [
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

export function LandingPage() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 flex items-center justify-center text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="font-bold text-lg tracking-tight">SkillVerse AI</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="rounded-xl p-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-600" />}
            </button>
            <Link
              to="/login"
              className="px-4 py-2 text-sm font-medium rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 shadow-sm"
            >
              Join Workplace
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 pb-14">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-300 mb-6">
            <Bot className="h-3.5 w-3.5" />
            Agentic LangGraph + Multimodal Gemini AI
          </div>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Build Your Own Virtual IT Workplace & Work Like a Real Engineer.
          </h1>
          <p className="mt-5 text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            SkillVerse AI pairs students with five specialized AI colleagues — Manager, Client,
            Developer, Code Reviewer, and HR Lead — inside an end-to-end software company workflow
            powered by LangGraph, Google Gemini, Monaco Editor, and PostgreSQL.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-500 shadow-md"
            >
              Enter Virtual Office
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-6 py-3 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Create Student Account
            </Link>
          </div>
        </div>

        {/* 5 AI Employees */}
        <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {(Object.keys(AGENT_META) as AgentRole[]).map((role) => {
            const agent = AGENT_META[role];
            return (
              <div
                key={role}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs"
              >
                <AgentAvatar role={role} size="md" />
                <h3 className="mt-3 font-semibold text-sm">{agent.name}</h3>
                <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                  {agent.title}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* LangGraph Workflow Strip */}
      <section className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-indigo-600 dark:text-indigo-400 mb-4">
            <GitBranch className="h-4 w-4" />
            Coordinated LangGraph Workflow
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {WORKFLOW_STEPS.map((step, idx) => (
              <div key={step} className="flex items-center gap-2">
                <span className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium">
                  {idx + 1}. {step}
                </span>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          {
            icon: Briefcase,
            title: 'Kanban Project Execution',
            desc: 'AI Client intakes requirements; AI Manager plans sprints, assigns tasks, and tracks deadlines.',
          },
          {
            icon: Code2,
            title: 'Monaco Developer Studio',
            desc: 'Write multi-language code, ask AI Developer to debug or optimize, and submit for review.',
          },
          {
            icon: ShieldCheck,
            title: 'Automated Code Reviews',
            desc: 'Static analysis combined with Gemini LLM review produces quality, correctness, and security scores.',
          },
          {
            icon: FileSearch,
            title: 'Multimodal & HR Interviews',
            desc: 'Analyze images, PDFs, and voice input with Gemini, plus take live AI HR mock interviews.',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6"
            >
              <div className="h-10 w-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-base">{item.title}</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{item.desc}</p>
            </div>
          );
        })}
      </section>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
        SkillVerse AI — Virtual Workplace Using Agentic & Multimodal AI • Built with React, FastAPI, LangGraph, Gemini & Supabase PostgreSQL
      </footer>
    </div>
  );
}
