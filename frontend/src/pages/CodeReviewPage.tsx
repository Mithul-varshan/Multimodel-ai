import { useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { api, getApiError } from '../lib/api';
import type { ReviewBundle, Submission } from '../types';

export function CodeReviewPage() {
  const [bundles, setBundles] = useState<ReviewBundle[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [evaluatingId, setEvaluatingId] = useState<number | null>(null);
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      const [revRes, subRes] = await Promise.all([
        api.get<ReviewBundle[]>('/api/reviews'),
        api.get<Submission[]>('/api/workspace/submissions'),
      ]);
      setBundles(revRes.data);
      setSubmissions(subRes.data);
    } catch (err) {
      setError(getApiError(err));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const triggerReview = async (submissionId: number) => {
    setEvaluatingId(submissionId);
    setError('');
    try {
      await api.post(`/api/reviews/evaluate/${submissionId}`);
      await loadData();
    } catch (err) {
      setError(getApiError(err, 'Review evaluation failed.'));
    } finally {
      setEvaluatingId(null);
    }
  };

  const reviewedSubIds = new Set(bundles.map((b) => b.review.submission_id));
  const pendingSubmissions = submissions.filter((s) => !reviewedSubIds.has(s.id));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Code Review Dashboard</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Static code analysis + Gemini AI Reviewer evaluation + AI Manager release decisions.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-500">
          {error}
        </div>
      )}

      {pendingSubmissions.length > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5">
          <h2 className="text-sm font-bold mb-3">Awaiting AI Reviewer Evaluation</h2>
          <div className="flex flex-wrap gap-3">
            {pendingSubmissions.map((s) => (
              <div
                key={s.id}
                className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5"
              >
                <div className="text-xs">
                  <div className="font-semibold">{s.filename}</div>
                  <div className="text-slate-400">{s.language}</div>
                </div>
                <button
                  disabled={evaluatingId === s.id}
                  onClick={() => triggerReview(s.id)}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
                >
                  {evaluatingId === s.id ? 'Evaluating...' : 'Evaluate Now'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {bundles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500">
          No code reviews yet. Submit code from the Developer Workspace to trigger an AI review.
        </div>
      ) : (
        <div className="space-y-5">
          {bundles.map(({ review, submission, project_title }) => (
            <div
              key={review.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold">
                      {submission?.filename || `Submission #${review.submission_id}`} — {project_title}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Reviewed by {review.reviewer_agent} • {new Date(review.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      review.manager_decision.includes('Approved')
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                        : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                    }`}
                  >
                    {review.manager_decision}
                  </span>
                  {submission && (
                    <button
                      disabled={evaluatingId === submission.id}
                      onClick={() => triggerReview(submission.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Re-Review
                    </button>
                  )}
                </div>
              </div>

              {/* Score grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Overall Score', val: review.overall_score },
                  { label: 'Code Quality', val: review.quality_score },
                  { label: 'Correctness', val: review.correctness_score },
                  { label: 'Security', val: review.security_score },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-center"
                  >
                    <div className="text-[11px] font-medium text-slate-400">{m.label}</div>
                    <div className="mt-1 text-xl font-bold text-indigo-600 dark:text-indigo-400">
                      {m.val}/100
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
                  <div className="font-bold text-emerald-600 dark:text-emerald-400 mb-1">Strengths</div>
                  <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{review.strengths}</p>
                </div>
                <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3.5">
                  <div className="font-bold text-rose-600 dark:text-rose-400 mb-1">Issues Found</div>
                  <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{review.issues_found}</p>
                </div>
                <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3.5">
                  <div className="font-bold text-indigo-600 dark:text-indigo-400 mb-1">Recommendations</div>
                  <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{review.recommendations}</p>
                </div>
              </div>

              {submission && (
                <details className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <summary className="text-xs font-semibold cursor-pointer">
                    View Submitted Code & Static Diagnostics
                  </summary>
                  <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 text-slate-100 p-3 text-xs">
                    {submission.code_content}
                  </pre>
                </details>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
