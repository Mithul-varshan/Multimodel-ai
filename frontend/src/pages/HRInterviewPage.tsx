import { useEffect, useState } from 'react';
import { Award, Mic, Play, Send, UserCheck } from 'lucide-react';
import { api, getApiError } from '../lib/api';
import { AgentAvatar } from '../components/AgentAvatar';
import type { InterviewItem } from '../types';

export function HRInterviewPage() {
  const [interviews, setInterviews] = useState<InterviewItem[]>([]);
  const [active, setActive] = useState<InterviewItem | null>(null);

  const [roleTarget, setRoleTarget] = useState('Full-Stack Software Engineer');
  const [topic, setTopic] = useState('Python, React, REST APIs & System Design');
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [totalQuestions, setTotalQuestions] = useState(4);

  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<InterviewItem[]>('/api/interviews')
      .then((res) => {
        setInterviews(res.data);
        if (res.data.length > 0) setActive(res.data[0]);
      })
      .catch((err) => setError(getApiError(err)));
  }, []);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post<InterviewItem>('/api/interviews/start', {
        role_target: roleTarget,
        topic,
        difficulty,
        total_questions: totalQuestions,
      });
      setInterviews((prev) => [res.data, ...prev]);
      setActive(res.data);
      setAnswer('');
    } catch (err) {
      setError(getApiError(err, 'Unable to start HR interview.'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !answer.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.post<InterviewItem>(`/api/interviews/${active.id}/answer`, {
        answer: answer.trim(),
      });
      setActive(res.data);
      setInterviews((prev) => prev.map((i) => (i.id === res.data.id ? res.data : i)));
      setAnswer('');
    } catch (err) {
      setError(getApiError(err, 'Unable to submit answer.'));
    } finally {
      setLoading(false);
    }
  };

  const handleVoiceAnswer = () => {
    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setError('Speech recognition is unavailable in this browser; please type your answer.');
      return;
    }
    const rec = new SpeechRecognitionCtor();
    rec.lang = 'en-US';
    rec.onresult = (ev: any) => {
      const text = ev.results[0][0].transcript;
      setAnswer((prev) => (prev ? `${prev} ${text}` : text));
    };
    rec.start();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">AI HR Mock Interview</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Sophia Bennett (AI HR) asks technical questions one by one, scores communication & depth, and builds your interview report.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-500">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: New Interview + Past Sessions */}
        <div className="space-y-5">
          <form
            onSubmit={handleStart}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <div className="flex items-center gap-2.5 mb-2">
              <AgentAvatar role="hr" size="sm" />
              <div className="text-sm font-bold">Start New Interview</div>
            </div>

            <input
              required
              value={roleTarget}
              onChange={(e) => setRoleTarget(e.target.value)}
              placeholder="Target Role"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
            <input
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Focus Topics"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced')}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
              <select
                value={totalQuestions}
                onChange={(e) => setTotalQuestions(Number(e.target.value))}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              >
                <option value={3}>3 Questions</option>
                <option value={4}>4 Questions</option>
                <option value={5}>5 Questions</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              {loading ? 'Preparing...' : 'Begin Mock Interview'}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Interview History ({interviews.length})
            </h2>
            {interviews.map((item) => (
              <button
                key={item.id}
                onClick={() => setActive(item)}
                className={`w-full text-left rounded-xl p-3 border transition-colors cursor-pointer ${
                  active?.id === item.id
                    ? 'border-indigo-500 bg-indigo-500/5'
                    : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="truncate">{item.role_target}</span>
                  <span
                    className={
                      item.status === 'completed' ? 'text-emerald-500' : 'text-amber-500'
                    }
                  >
                    {item.status === 'completed' ? `${item.overall_score}/100` : 'In Progress'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {item.difficulty} • {item.current_question_index}/{item.total_questions} Qs
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Active Interview Transcript */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col">
          {!active ? (
            <div className="py-16 text-center text-sm text-slate-500">
              <UserCheck className="h-8 w-8 mx-auto text-pink-500 mb-3" />
              Start a new mock interview on the left to practice with Sophia Bennett.
            </div>
          ) : (
            <div className="space-y-5 flex-1 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-bold">{active.role_target}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {active.topic} • {active.difficulty} • Question {active.current_question_index} of {active.total_questions}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <div className="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5">
                    Tech: <strong>{active.technical_score}</strong>
                  </div>
                  <div className="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5">
                    Comm: <strong>{active.communication_score}</strong>
                  </div>
                </div>
              </div>

              <div className="space-y-4 flex-1 overflow-y-auto">
                {active.transcript_json.map((q) => (
                  <div key={q.question_number} className="space-y-2.5">
                    <div className="rounded-2xl bg-slate-100 dark:bg-slate-800 p-4 text-sm">
                      <span className="text-xs font-bold text-pink-600 dark:text-pink-400 block mb-1">
                        Sophia Bennett (AI HR) — Question {q.question_number}
                      </span>
                      {q.question}
                    </div>

                    {q.answer && (
                      <div className="ml-6 rounded-2xl bg-indigo-600 text-white p-4 text-sm">
                        <span className="text-[11px] font-semibold opacity-80 block mb-1">
                          Your Response
                        </span>
                        {q.answer}
                      </div>
                    )}

                    {q.feedback && (
                      <div className="ml-6 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs text-slate-700 dark:text-slate-200">
                        <div className="font-semibold text-emerald-600 dark:text-emerald-400 mb-0.5">
                          Evaluation: Technical {q.technical_score}/100 • Communication {q.communication_score}/100
                        </div>
                        {q.feedback}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {active.status === 'completed' ? (
                <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-5 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <Award className="h-5 w-5 text-indigo-500" />
                    Final Interview Score: {active.overall_score}/100
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-200">
                    {active.feedback_summary}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmitAnswer} className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <textarea
                    rows={3}
                    required
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder="Type or speak your answer..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-sm"
                  />
                  <div className="flex justify-between items-center">
                    <button
                      type="button"
                      onClick={handleVoiceAnswer}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Mic className="h-3.5 w-3.5 text-rose-500" /> Speak Answer
                    </button>
                    <button
                      type="submit"
                      disabled={loading || !answer.trim()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {loading ? 'Evaluating...' : 'Submit Answer'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
