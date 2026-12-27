import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Mic, MicOff, Paperclip, Plus, Send, Sparkles } from 'lucide-react';
import { api, getApiError } from '../lib/api';
import { AGENT_META, AgentAvatar } from '../components/AgentAvatar';
import type {
  AgentRole,
  ChatMessage,
  Conversation,
  Project,
  UploadedFileItem,
} from '../types';

export function AIChatPage() {
  const [searchParams] = useSearchParams();
  const initialAgent = (searchParams.get('agent') as AgentRole) || 'manager';

  const [agentRole, setAgentRole] = useState<AgentRole>(
    AGENT_META[initialAgent] ? initialAgent : 'manager'
  );
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | ''>('');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [attachmentId, setAttachmentId] = useState<number | ''>('');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function init() {
      try {
        const [projRes, fileRes] = await Promise.all([
          api.get<Project[]>('/api/projects'),
          api.get<UploadedFileItem[]>('/api/multimodal/files'),
        ]);
        setProjects(projRes.data);
        setFiles(fileRes.data);
        if (projRes.data.length > 0) setSelectedProjectId(projRes.data[0].id);
      } catch (err) {
        setError(getApiError(err));
      }
    }
    init();
  }, []);

  const loadConversations = async (role: AgentRole) => {
    try {
      const res = await api.get<Conversation[]>(`/api/agents/conversations?agent_role=${role}`);
      setConversations(res.data);
      if (res.data.length > 0) {
        setActiveConvId(res.data[0].id);
        const msgRes = await api.get<ChatMessage[]>(
          `/api/agents/conversations/${res.data[0].id}/messages`
        );
        setMessages(msgRes.data);
      } else {
        setActiveConvId(null);
        setMessages([]);
      }
    } catch (err) {
      setError(getApiError(err));
    }
  };

  useEffect(() => {
    loadConversations(agentRole);
  }, [agentRole]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const selectConversation = async (convId: number) => {
    setActiveConvId(convId);
    try {
      const res = await api.get<ChatMessage[]>(`/api/agents/conversations/${convId}/messages`);
      setMessages(res.data);
    } catch (err) {
      setError(getApiError(err));
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim() || sending) return;
    setSending(true);
    setError('');
    try {
      const res = await api.post('/api/agents/chat', {
        agent_role: agentRole,
        message: input.trim(),
        conversation_id: activeConvId,
        project_id: selectedProjectId || null,
        attachment_file_id: attachmentId || null,
      });
      setInput('');
      setAttachmentId('');
      const conv: Conversation = res.data.conversation;
      if (!activeConvId) {
        setActiveConvId(conv.id);
        setConversations((prev) => [conv, ...prev]);
      }
      setMessages((prev) => [...prev, res.data.user_message, res.data.agent_message]);
    } catch (err) {
      setError(getApiError(err, 'Failed to get AI response.'));
    } finally {
      setSending(false);
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setError('Browser Speech Recognition is unavailable here. Use the Multimodal AI page to upload an audio file for Gemini transcription.');
      return;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    setListening(true);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setListening(false);
    };
    recognition.onerror = () => {
      setListening(false);
      setError('Voice recognition could not capture audio.');
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const activeMeta = AGENT_META[agentRole];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 h-[calc(100vh-8.5rem)] min-h-[560px]">
      {/* Left: Agents & Conversations */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col overflow-hidden">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
          Select AI Employee
        </div>
        <div className="space-y-1.5">
          {(Object.keys(AGENT_META) as AgentRole[]).map((role) => {
            const meta = AGENT_META[role];
            const selected = role === agentRole;
            return (
              <button
                key={role}
                onClick={() => setAgentRole(role)}
                className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer ${
                  selected
                    ? 'bg-indigo-600 text-white'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <AgentAvatar role={role} size="sm" online={!selected} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{meta.name}</div>
                  <div
                    className={`text-[11px] truncate ${
                      selected ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {meta.title}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Threads
          </span>
          <button
            onClick={() => {
              setActiveConvId(null);
              setMessages([]);
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> New
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1">
          {conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => selectConversation(c.id)}
              className={`w-full text-left rounded-lg px-2.5 py-2 text-xs truncate cursor-pointer ${
                activeConvId === c.id
                  ? 'bg-slate-100 dark:bg-slate-800 font-semibold'
                  : 'text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              {c.title}
            </button>
          ))}
        </div>
      </div>

      {/* Right: Chat Window */}
      <div className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
        {/* Chat header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <AgentAvatar role={agentRole} size="md" />
            <div>
              <h2 className="text-sm font-bold">{activeMeta.name}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{activeMeta.title}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-400">Project:</label>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value ? Number(e.target.value) : '')}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
            >
              <option value="">General Context</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto">
              <Sparkles className="h-8 w-8 text-indigo-500 mb-3" />
              <h3 className="text-sm font-semibold">Start collaborating with {activeMeta.name}</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Ask about requirements, sprint deadlines, architecture, debugging, code quality, or attach an uploaded file for multimodal analysis.
              </p>
            </div>
          )}

          {messages.map((m) => {
            const isUser = m.sender_type === 'user';
            return (
              <div key={m.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                    isUser
                      ? 'bg-indigo-600 text-white rounded-br-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-xs'
                  }`}
                >
                  {m.attachment_file_id && (
                    <div className="mb-1.5 text-[11px] opacity-80 flex items-center gap-1">
                      <Paperclip className="h-3 w-3" />
                      Attached file #{m.attachment_file_id}
                    </div>
                  )}
                  {m.content}
                </div>
              </div>
            );
          })}
          {sending && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-slate-100 dark:bg-slate-800 px-4 py-2.5 text-xs text-slate-500">
                {activeMeta.name} is thinking...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {error && (
          <div className="mx-5 mb-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
            {error}
          </div>
        )}

        {/* Composer */}
        <form onSubmit={handleSend} className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
          {files.length > 0 && (
            <div className="flex items-center gap-2">
              <Paperclip className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={attachmentId}
                onChange={(e) => setAttachmentId(e.target.value ? Number(e.target.value) : '')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs"
              >
                <option value="">Attach an uploaded multimodal file (optional)</option>
                {files.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.original_filename} ({f.file_type})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`rounded-xl p-2.5 border transition-colors cursor-pointer ${
                listening
                  ? 'border-rose-500 bg-rose-500/15 text-rose-500'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500'
              }`}
              title="Voice Input"
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Message ${activeMeta.name} (${activeMeta.title})...`}
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
