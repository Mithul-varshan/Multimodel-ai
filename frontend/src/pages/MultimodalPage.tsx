import { useEffect, useRef, useState } from 'react';
import { FileCode, FileText, Image as ImageIcon, Mic, Square, Upload, Volume2 } from 'lucide-react';
import { API_BASE_URL, api, getApiError } from '../lib/api';
import type { Project, UploadedFileItem } from '../types';

export function MultimodalPage() {
  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedFile, setSelectedFile] = useState<UploadedFileItem | null>(null);
  const [projectId, setProjectId] = useState<number | ''>('');
  const [prompt, setPrompt] = useState(
    'Analyze this file thoroughly: explain what it shows, extract requirements or bugs, and suggest engineering next steps.'
  );
  const [uploading, setUploading] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  useEffect(() => {
    async function init() {
      try {
        const [fRes, pRes] = await Promise.all([
          api.get<UploadedFileItem[]>('/api/multimodal/files'),
          api.get<Project[]>('/api/projects'),
        ]);
        setFiles(fRes.data);
        setProjects(pRes.data);
        if (fRes.data.length > 0) setSelectedFile(fRes.data[0]);
      } catch (err) {
        setError(getApiError(err));
      }
    }
    init();
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      if (projectId) form.append('project_id', String(projectId));
      form.append('prompt', prompt);
      form.append('analyze', 'true');

      const res = await api.post<UploadedFileItem>('/api/multimodal/upload', form);
      setFiles((prev) => [res.data, ...prev]);
      setSelectedFile(res.data);
    } catch (err) {
      setError(getApiError(err, 'Upload or Gemini analysis failed.'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleReanalyze = async () => {
    if (!selectedFile) return;
    setReanalyzing(true);
    setError('');
    try {
      const res = await api.post<UploadedFileItem>(`/api/multimodal/analyze/${selectedFile.id}`, {
        prompt,
      });
      setFiles((prev) => prev.map((f) => (f.id === res.data.id ? res.data : f)));
      setSelectedFile(res.data);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setReanalyzing(false);
    }
  };

  const startVoiceRecording = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Microphone recording is unavailable in this browser context.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const form = new FormData();
        form.append('file', blob, 'voice-note.webm');
        setUploading(true);
        try {
          const res = await api.post<{ file: UploadedFileItem; transcript: string }>(
            '/api/multimodal/transcribe',
            form
          );
          setTranscript(res.data.transcript);
          setFiles((prev) => [res.data.file, ...prev]);
          setSelectedFile(res.data.file);
        } catch (err) {
          setError(getApiError(err, 'Audio transcription failed.'));
        } finally {
          setUploading(false);
        }
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
    } catch {
      setError('Microphone permission denied or no audio device found.');
    }
  };

  const stopVoiceRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const resolveUrl = (publicUrl: string) => `${API_BASE_URL}${publicUrl}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Multimodal AI Workspace</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Upload images, PDFs, code files, or voice audio for Gemini multimodal understanding and transcription.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-500">
          {error}
        </div>
      )}

      {/* Upload & Voice Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold uppercase text-slate-400 mb-1.5">
              Analysis Prompt for Gemini
            </label>
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400 mb-1.5">
              Link to Project (Optional)
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value ? Number(e.target.value) : '')}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            >
              <option value="">General Workspace</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 cursor-pointer">
            <Upload className="h-4 w-4" />
            {uploading ? 'Processing with Gemini...' : 'Upload Image / PDF / Code / Audio'}
            <input
              type="file"
              onChange={handleFileUpload}
              disabled={uploading}
              accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.wav,.mp3,.webm,.ogg,.m4a,.py,.js,.ts,.tsx,.java,.sql,.txt,.md,.json"
              className="hidden"
            />
          </label>

          {!recording ? (
            <button
              type="button"
              onClick={startVoiceRecording}
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Mic className="h-4 w-4 text-rose-500" />
              Record Voice Note
            </button>
          ) : (
            <button
              type="button"
              onClick={stopVoiceRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-500 cursor-pointer"
            >
              <Square className="h-4 w-4" />
              Stop & Transcribe
            </button>
          )}
        </div>

        {transcript && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm">
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              Latest Voice Transcript:{' '}
            </span>
            {transcript}
          </div>
        )}
      </div>

      {/* File Gallery + Preview + Explanation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Uploaded Artifacts ({files.length})
          </h2>
          {files.length === 0 && (
            <p className="text-xs text-slate-500">No files uploaded yet.</p>
          )}
          {files.map((f) => {
            const Icon =
              f.file_type === 'image'
                ? ImageIcon
                : f.file_type === 'pdf'
                ? FileText
                : f.file_type === 'audio'
                ? Volume2
                : FileCode;
            return (
              <button
                key={f.id}
                onClick={() => setSelectedFile(f)}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                  selectedFile?.id === f.id
                    ? 'bg-indigo-600 text-white'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate">{f.original_filename}</div>
                  <div
                    className={`text-[10px] uppercase ${
                      selectedFile?.id === f.id ? 'text-indigo-100' : 'text-slate-400'
                    }`}
                  >
                    {f.file_type} • {(f.file_size / 1024).toFixed(1)} KB
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          {!selectedFile ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Upload or select an image, PDF, audio clip, or code file to preview and inspect Gemini's analysis.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h2 className="text-base font-bold">{selectedFile.original_filename}</h2>
                  <p className="text-xs text-slate-400">
                    {selectedFile.mime_type} • Uploaded {new Date(selectedFile.created_at).toLocaleString()}
                  </p>
                </div>
                <button
                  disabled={reanalyzing}
                  onClick={handleReanalyze}
                  className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
                >
                  {reanalyzing ? 'Analyzing...' : 'Re-Analyze with Prompt'}
                </button>
              </div>

              {/* Visual / Media Preview */}
              {selectedFile.file_type === 'image' && (
                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 flex justify-center p-3">
                  <img
                    src={resolveUrl(selectedFile.public_url)}
                    alt={selectedFile.original_filename}
                    className="max-h-72 object-contain rounded-lg"
                  />
                </div>
              )}

              {selectedFile.file_type === 'pdf' && (
                <div className="space-y-2">
                  <iframe
                    src={resolveUrl(selectedFile.public_url)}
                    title={selectedFile.original_filename}
                    className="w-full h-64 rounded-xl border border-slate-200 dark:border-slate-800"
                  />
                  {selectedFile.extracted_text && (
                    <details className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs">
                      <summary className="font-semibold cursor-pointer">Extracted PDF Text</summary>
                      <pre className="mt-2 whitespace-pre-wrap text-slate-600 dark:text-slate-300">
                        {selectedFile.extracted_text}
                      </pre>
                    </details>
                  )}
                </div>
              )}

              {selectedFile.file_type === 'audio' && (
                <audio controls src={resolveUrl(selectedFile.public_url)} className="w-full" />
              )}

              {selectedFile.file_type === 'code' && selectedFile.extracted_text && (
                <pre className="max-h-56 overflow-auto rounded-xl bg-slate-950 text-slate-100 p-4 text-xs">
                  {selectedFile.extracted_text}
                </pre>
              )}

              {/* Gemini Explanation */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2">
                  Gemini Multimodal Explanation
                </h3>
                <div className="text-sm whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-200">
                  {selectedFile.ai_explanation || 'No explanation generated yet.'}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
