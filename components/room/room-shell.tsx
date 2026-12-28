'use client';

import { Button } from '@/components/ui/button';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/nextjs';
import { VideoPanel } from '@/components/room/video-panel';
import { ChatPanel, type RoomMessage } from '@/components/room/chat-panel';
import { CodeEditor } from '@/components/room/code-editor';
import { createRunnerFrame } from '@/components/room/iframe-runner';
import { FileExplorer } from '@/components/room/file-explorer';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import type { CodeFile } from '@/lib/types';

const LANGUAGES = ['TypeScript', 'JavaScript', 'Python', 'C++', 'Java', 'Go', 'SQL'] as const;
const ENABLE_PYTHON_SQL = false;
type RoomLanguage = (typeof LANGUAGES)[number];
interface LastRun {
  runId: string;
  fileName: string;
  language: RoomLanguage;
  lines: string[];
  ranBy?: string;
  ranAt?: string;
}
const LANGUAGE_SET = new Set<string>(LANGUAGES);
type SyncState = 'connecting' | 'synced' | 'saving' | 'error';

async function notifyMentorJoined(sessionId: string) {
  try {
    const response = await fetch(`/api/room/${sessionId}/mentor-joined`, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const result = await response.json() as { reason?: string };
    if (process.env.NODE_ENV !== 'production') console.info('[mentor-joined]', result.reason ?? `HTTP ${response.status}`);
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') console.info('[mentor-joined] request_failed', error instanceof Error ? error.message : 'Request failed');
  }
}

const LANGUAGE_EXTENSIONS: Record<RoomLanguage, string> = {
  TypeScript: 'ts',
  JavaScript: 'js',
  Python: 'py',
  'C++': 'cpp',
  Java: 'java',
  Go: 'go',
  SQL: 'sql',
};

const EXTENSION_LANGUAGES = Object.fromEntries(
  Object.entries(LANGUAGE_EXTENSIONS).map(([language, extension]) => [extension, language])
) as Record<string, RoomLanguage>;

const sampleFiles: CodeFile[] = [
  {
    name: 'session.ts',
    language: 'TypeScript',
    content: '// Start coding collaboratively here...\n',
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isRoomLanguage(value: string): value is RoomLanguage {
  return LANGUAGE_SET.has(value);
}

function parseWorkspace(value: unknown): {
  files: CodeFile[];
  activeFileName: string;
  language: RoomLanguage;
  notes: string;
  lastRun: LastRun | null;
  updatedAt: string | null;
} | null {
  if (!isRecord(value)) return null;
  const rawFiles = value.files;
  if (!Array.isArray(rawFiles) || rawFiles.length < 1 || !rawFiles.every((file) =>
    isRecord(file) && typeof file.name === 'string' && typeof file.content === 'string' &&
    typeof file.language === 'string' && isRoomLanguage(file.language)
  )) return null;
  const files = rawFiles as CodeFile[];
  const activeFileName = value.active_file_name;
  const language = value.language;
  const notes = value.session_notes;
  if (typeof activeFileName !== 'string' || !files.some((file) => file.name === activeFileName) ||
      typeof language !== 'string' || !isRoomLanguage(language) || typeof notes !== 'string') return null;
  return {
    files,
    activeFileName,
    language,
    notes,
    lastRun: parseLastRun(value.last_run),
    updatedAt: typeof value.updated_at === 'string' ? value.updated_at : null,
  };
}

function parseLastRun(value: unknown): LastRun | null {
  if (!isRecord(value) || typeof value.runId !== 'string' || typeof value.fileName !== 'string' ||
      typeof value.language !== 'string' || !isRoomLanguage(value.language) || !Array.isArray(value.lines) ||
      !value.lines.every((line) => typeof line === 'string')) return null;
  return { runId: value.runId, fileName: value.fileName, language: value.language, lines: value.lines, ranBy: typeof value.ran_by === 'string' ? value.ran_by : undefined, ranAt: typeof value.ran_at === 'string' ? value.ran_at : undefined };
}

function getLanguageForFile(fileName: string): RoomLanguage | undefined {
  const extension = fileName.split('.').pop()?.toLowerCase();
  return extension ? EXTENSION_LANGUAGES[extension] : undefined;
}

function fileNameForLanguage(fileName: string, language: RoomLanguage): string {
  const baseName = fileName.replace(/\.[^.]+$/, '');
  return `${baseName}.${LANGUAGE_EXTENSIONS[language]}`;
}

function starterComment(language: RoomLanguage): string {
  if (language === 'Python') return '# Start coding collaboratively here...\n';
  if (language === 'Java') return 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello World");\n  }\n}\n';
  if (language === 'SQL') return 'SELECT "Hello World";\n';
  if (language === 'Go') return 'package main\n\nimport "fmt"\n\nfunc main() {\n  fmt.Println("Hello World")\n}\n';
  if (language === 'C++') return '#include <iostream>\n\nint main() {\n  std::cout << "Hello World" << std::endl;\n  return 0;\n}\n';
  if (language === 'TypeScript') return 'console.log("Hello World");\n';
  return 'console.log("Hello World");\n';
}

interface RoomShellProps {
  sessionId: string;
  currentUserId: string;
  currentUserName: string;
  otherUserName: string;
  mentorName: string;
  mentorAvatarUrl: string;
  sessionTopic: string;
  startTime: string;
  leaveHref: string;
  initialMessages: RoomMessage[];
}

export function RoomShell({
  sessionId,
  currentUserId,
  currentUserName,
  otherUserName,
  mentorName,
  mentorAvatarUrl,
  sessionTopic,
  startTime,
  leaveHref,
  initialMessages,
}: RoomShellProps) {
  const { isLoaded, isSignedIn } = useAuth();
  const [isMobile, setIsMobile] = useState<boolean | null>(null);
  const [files, setFiles] = useState<CodeFile[]>(sampleFiles);
  const [activeFileName, setActiveFileName] = useState(sampleFiles[0].name);
  const [language, setLanguage] = useState<RoomLanguage>('TypeScript');
  const [notes, setNotes] = useState('');
  const [workspaceLoaded, setWorkspaceLoaded] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>('connecting');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [workspaceRetryVersion, setWorkspaceRetryVersion] = useState(0);
  const [saveQueueVersion, setSaveQueueVersion] = useState(0);
  const [output, setOutput] = useState<string[]>([]);
  const [outputContext, setOutputContext] = useState<{ fileName: string; language: string; ranBy?: string } | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [shareError, setShareError] = useState(false);
  const [pythonLoadStatus, setPythonLoadStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [pythonLoadError, setPythonLoadError] = useState<string | null>(null);
  const pendingRunRef = useRef<{ fileName: string; language: string; source: string } | null>(null);
  const runFrameRef = useRef<HTMLIFrameElement | null>(null);
  const ensureRunnerFrameRef = useRef<() => HTMLIFrameElement>(() => { throw new Error('Runner frame is not ready.'); });
  const startPendingRunRef = useRef<() => void>(() => undefined);
  const failRunnerStartRef = useRef<() => void>(() => undefined);
  const frameReadyRef = useRef(false);
  const pythonLoadRequestedRef = useRef(false);
  const runTimerRef = useRef<number | null>(null);
  const runnerReadyTimerRef = useRef<number | null>(null);
  const pythonLoadTimerRef = useRef<number | null>(null);
  const runIdRef = useRef<string | null>(null);
  const pythonLoadStatusRef = useRef<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const lastUpdatedAtRef = useRef<string | null>(null);
  const lastSavedSnapshotRef = useRef('');
  const saveControllerRef = useRef<AbortController | null>(null);
  const saveQueuedRef = useRef(false);
  const lastRunSnapshotRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    const isMentor = leaveHref === '/dashboard/mentor';
    if (isMentor) {
      void notifyMentorJoined(sessionId);
      return;
    }
    void fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ sessionId }),
    }).catch(() => { /* Notification work must never block entering a room. */ });
  }, [isLoaded, isSignedIn, leaveHref, sessionId]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 1023px)');
    const updateIsMobile = () => setIsMobile(mediaQuery.matches);
    updateIsMobile();
    mediaQuery.addEventListener('change', updateIsMobile);
    return () => mediaQuery.removeEventListener('change', updateIsMobile);
  }, []);

  useEffect(() => {
    let active = true;
    let inFlight = false;
    let firstLoad = true;
    let pollTimer: number | null = null;
    let requestController: AbortController | null = null;

    const scheduleNextRead = (delay: number) => {
      if (!active) return;
      if (pollTimer !== null) window.clearTimeout(pollTimer);
      pollTimer = window.setTimeout(() => {
        pollTimer = null;
        void readWorkspace();
      }, delay);
    };

    const readWorkspace = async () => {
      if (!active || !isLoaded || !isSignedIn || inFlight) return;
      if (!isSignedIn) {
        setSyncState('error');
        setSyncError('Sign in to load the shared room workspace.');
        return;
      }
      inFlight = true;
      const controller = new AbortController();
      requestController = controller;
      // Leave time for server auth + one timed session retry + workspace lookup.
      const timeoutId = window.setTimeout(() => controller.abort(), 75_000);
      try {
        const response = await fetch(`/api/room/${sessionId}/workspace`, {
          cache: 'no-store',
          credentials: 'same-origin',
          signal: controller.signal,
        });
        if (!active) return;
        const result = await response.json() as { workspace?: unknown; error?: string };
        if (!response.ok) {
          const code = (result as { code?: string }).code;
          throw new Error(response.status === 401
            ? 'Clerk authentication is not ready for workspace access. Retry after the session finishes refreshing.'
            : `${result.error || `Workspace load failed (HTTP ${response.status}).`}${code ? ` [${code}]` : ''}`);
        }
        const workspace = parseWorkspace(result.workspace);
        if (!workspace) throw new Error('The server returned invalid room workspace data.');

        const isNewer = workspace.updatedAt && (!lastUpdatedAtRef.current || workspace.updatedAt > lastUpdatedAtRef.current);
        if (firstLoad || isNewer) {
          setFiles(workspace.files);
          setActiveFileName(workspace.activeFileName);
          setLanguage(workspace.language);
          setNotes(workspace.notes);
          lastUpdatedAtRef.current = workspace.updatedAt;
          lastSavedSnapshotRef.current = JSON.stringify({ files: workspace.files, activeFileName: workspace.activeFileName, language: workspace.language, notes: workspace.notes });
        }
        const lastRunSnapshot = workspace.lastRun?.runId ?? 'null';
        if (lastRunSnapshot !== lastRunSnapshotRef.current) {
          lastRunSnapshotRef.current = lastRunSnapshot;
          setOutput(workspace.lastRun?.lines ?? []);
          setOutputContext(workspace.lastRun ? { fileName: workspace.lastRun.fileName, language: workspace.lastRun.language, ranBy: workspace.lastRun.ranBy === currentUserId ? 'You' : 'Other participant' } : null);
        }
        firstLoad = false;
        setWorkspaceLoaded(true);
        setSyncState('synced');
        setSyncError(null);
        scheduleNextRead(1500);
      } catch (error) {
        if (active) {
          setSyncState('error');
          setSyncError(error instanceof DOMException && error.name === 'AbortError'
            ? 'Workspace request timed out. Use Retry to try again.'
            : error instanceof Error ? error.message : 'Could not load shared workspace.');
        }
      } finally {
        window.clearTimeout(timeoutId);
        inFlight = false;
        if (requestController === controller) requestController = null;
      }
    };

    if (!isLoaded) setSyncState('connecting');
    else if (!isSignedIn) {
      setSyncState('error');
      setSyncError('Sign in to load the shared room workspace.');
    } else void readWorkspace();
    return () => {
      active = false;
      if (pollTimer !== null) window.clearTimeout(pollTimer);
      requestController?.abort();
      saveControllerRef.current?.abort();
    };
  }, [currentUserId, isLoaded, isSignedIn, sessionId, workspaceRetryVersion]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !workspaceLoaded) return;
    const workspace = { files, activeFileName, language, notes };
    const snapshot = JSON.stringify(workspace);
    if (snapshot === lastSavedSnapshotRef.current) return;

    const timer = window.setTimeout(async () => {
      if (saveControllerRef.current) {
        saveQueuedRef.current = true;
        return;
      }
      const controller = new AbortController();
      saveControllerRef.current = controller;
      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 75_000);
      setSyncState('saving');
      try {
        const response = await fetch(`/api/room/${sessionId}/workspace`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          signal: controller.signal,
          body: JSON.stringify(workspace),
        });
        const result = await response.json() as { workspace?: unknown; error?: string; code?: string };
        if (!response.ok) {
          throw new Error(response.status === 401
            ? 'Clerk authentication is not ready for workspace access. Use Retry after the session finishes refreshing.'
            : `${result.error || `Workspace save failed (HTTP ${response.status}).`}${result.code ? ` [${result.code}]` : ''}`);
        }
        const saved = parseWorkspace(result.workspace);
        if (!saved) throw new Error('The server returned invalid saved workspace data.');
        lastUpdatedAtRef.current = saved.updatedAt;
        lastSavedSnapshotRef.current = snapshot;
        setSyncState('synced');
        setSyncError(null);
      } catch (error) {
        if (!controller.signal.aborted || timedOut) {
          setSyncState('error');
          setSyncError(error instanceof DOMException && error.name === 'AbortError'
            ? 'Workspace save timed out. Use Retry to try again.'
            : error instanceof Error ? error.message : 'Could not save shared workspace.');
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (saveControllerRef.current === controller) {
          saveControllerRef.current = null;
          if (saveQueuedRef.current) {
            saveQueuedRef.current = false;
            setSaveQueueVersion((version) => version + 1);
          }
        }
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [activeFileName, files, isLoaded, isSignedIn, language, notes, sessionId, workspaceLoaded, workspaceRetryVersion, saveQueueVersion]);

  function retryWorkspaceSync() {
    setSyncError(null);
    setSyncState('connecting');
    setWorkspaceRetryVersion((version) => version + 1);
  }

  function handleCodeChange(newContent: string) {
    setFiles((prev) =>
      prev.map((f) =>
        f.name === activeFileName ? { ...f, content: newContent } : f
      )
    );
  }

  function handleSelectFile(fileName: string) {
    setActiveFileName(fileName);
    const fileLanguage = getLanguageForFile(fileName);
    if (!fileLanguage) return;

    setLanguage(fileLanguage);
    setFiles((prev) =>
      prev.map((file) => (file.name === fileName ? { ...file, language: fileLanguage } : file))
    );
  }

  function handleLanguageChange(newLang: string) {
    if (!isRoomLanguage(newLang)) return;
    const nextLanguage = newLang;
    const nextFileName = fileNameForLanguage(activeFileName, nextLanguage);
    setLanguage(nextLanguage);
    setActiveFileName(nextFileName);
    setFiles((prev) =>
      prev.map((file) =>
        file.name === activeFileName
          ? {
              ...file,
              name: nextFileName,
              language: nextLanguage,
              content: file.content === '// Start coding collaboratively here...\n' || file.content === '# Start coding collaboratively here...\n'
                ? starterComment(nextLanguage)
                : file.content,
            }
          : file
      )
    );
  }

  const saveLastRun = useCallback(async (fileName: string, runLanguage: string, lines: string[], source: string) => {
    const joined = lines.join('\n');
    const cappedLines = joined.length > 102_400 ? [...joined.slice(0, 102_400).split('\n'), '(output truncated)'] : lines;
    setOutput(cappedLines);
    setOutputContext({ fileName, language: runLanguage, ranBy: 'You' });
    setShareError(false);
    try {
      const response = await fetch('/api/code/execute', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', signal: AbortSignal.timeout(15_000), body: JSON.stringify({ sessionId, fileName, language: runLanguage, source, stdout: cappedLines.join('\n'), stderr: '' }) });
      if (!response.ok) throw new Error('Could not share output');
      const data = await response.json() as { last_run?: { runId?: string } };
      lastRunSnapshotRef.current = data.last_run?.runId ?? crypto.randomUUID();
    } catch {
      setShareError(true);
    }
  }, [sessionId]);

  function setPythonStatus(status: 'idle' | 'loading' | 'ready' | 'error', error: string | null = null) {
    pythonLoadStatusRef.current = status;
    setPythonLoadStatus(status);
    setPythonLoadError(error);
  }

  function startPendingRun() {
    const run = pendingRunRef.current;
    const frame = runFrameRef.current;
    if (!run || !frame || !frameReadyRef.current || (run.language === 'Python' && pythonLoadStatusRef.current !== 'ready')) return;
    const runId = crypto.randomUUID();
    runIdRef.current = runId;
    setOutput([]);
    frame.contentWindow?.postMessage({
      type: 'ROOM_RUN',
      payload: { runId, language: run.language, code: run.source, debug: process.env.NODE_ENV !== 'production' },
    }, '*');
    runTimerRef.current = window.setTimeout(() => stopCode(), 10_000);
  }
  startPendingRunRef.current = startPendingRun;

  function ensureRunnerFrame() {
    if (runFrameRef.current) return runFrameRef.current;
    const frame = createRunnerFrame();
    frame.onload = () => {
      if (runFrameRef.current !== frame) return;
      if (frameReadyRef.current) return;
      runnerReadyTimerRef.current = window.setTimeout(failRunnerStart, 5_000);
    };
    frame.onerror = failRunnerStart;
    runFrameRef.current = frame;
    document.body.appendChild(frame);
    return frame;
  }
  ensureRunnerFrameRef.current = ensureRunnerFrame;

  function discardRunnerFrame() {
    if (runnerReadyTimerRef.current !== null) window.clearTimeout(runnerReadyTimerRef.current);
    runnerReadyTimerRef.current = null;
    runFrameRef.current?.remove();
    runFrameRef.current = null;
    frameReadyRef.current = false;
    pythonLoadRequestedRef.current = false;
  }

  function failRunnerStart() {
    const pythonLoading = pythonLoadRequestedRef.current;
    if (runnerReadyTimerRef.current !== null) window.clearTimeout(runnerReadyTimerRef.current);
    runnerReadyTimerRef.current = null;
    if (runTimerRef.current !== null) window.clearTimeout(runTimerRef.current);
    runTimerRef.current = null;
    if (pythonLoadTimerRef.current !== null) window.clearTimeout(pythonLoadTimerRef.current);
    pythonLoadTimerRef.current = null;
    runIdRef.current = null;
    pendingRunRef.current = null;
    discardRunnerFrame();
    setIsRunning(false);
    setOutput(['Runner failed to start']);
    if (pythonLoading) setPythonStatus('error', 'Runner failed to start');
  }
  failRunnerStartRef.current = failRunnerStart;

  const requestPythonLoad = useCallback(() => {
    if (pythonLoadStatusRef.current === 'ready' || pythonLoadStatusRef.current === 'loading') return;
    setPythonStatus('loading');
    setIsRunning(Boolean(pendingRunRef.current));
    pythonLoadRequestedRef.current = true;
    const frame = ensureRunnerFrameRef.current();
    if (frameReadyRef.current) frame.contentWindow?.postMessage({ type: 'LOAD_PYTHON', debug: process.env.NODE_ENV !== 'production' }, '*');
    if (pythonLoadTimerRef.current !== null) window.clearTimeout(pythonLoadTimerRef.current);
    pythonLoadTimerRef.current = window.setTimeout(() => {
      discardRunnerFrame();
      pythonLoadTimerRef.current = null;
      setPythonStatus('error', 'Pyodide runtime loading timed out after 90 seconds. Check the network or browser security policy, then retry.');
      setIsRunning(false);
    }, 90_000);
  }, []);

  useEffect(() => {
    if (ENABLE_PYTHON_SQL && workspaceLoaded && (language === 'Python' || getLanguageForFile(activeFileName) === 'Python')) requestPythonLoad();
  }, [activeFileName, language, requestPythonLoad, workspaceLoaded]);

  function stopCode(message = 'Stopped: took longer than 10 seconds') {
    const run = pendingRunRef.current;
    const executionStarted = runTimerRef.current !== null;
    if (runTimerRef.current !== null) window.clearTimeout(runTimerRef.current);
    runTimerRef.current = null;
    runIdRef.current = null;
    setIsRunning(false);
    if (!executionStarted) {
      pendingRunRef.current = null;
      return;
    }
    pendingRunRef.current = null;
    discardRunnerFrame();
    if (run?.language === 'Python') setPythonStatus('idle');
    if (run) void saveLastRun(run.fileName, run.language, [message], run.source);
  }

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      const frame = runFrameRef.current;
      if (!frame || event.source !== frame.contentWindow || !event.data || typeof event.data !== 'object') return;
      const msg = event.data as { type?: string; roomRunId?: string; lines?: string[]; done?: boolean; reason?: string };
      if (msg.type === 'READY') {
        if (runnerReadyTimerRef.current !== null) window.clearTimeout(runnerReadyTimerRef.current);
        runnerReadyTimerRef.current = null;
        frameReadyRef.current = true;
        if (pythonLoadRequestedRef.current) {
          frame.contentWindow?.postMessage({ type: 'LOAD_PYTHON', debug: process.env.NODE_ENV !== 'production' }, '*');
        } else {
          startPendingRunRef.current();
        }
        return;
      }
      if (msg.type === 'BOOT_ERROR') {
        failRunnerStartRef.current();
        return;
      }
      if (msg.type === 'PYTHON_READY') {
        if (pythonLoadTimerRef.current !== null) window.clearTimeout(pythonLoadTimerRef.current);
        pythonLoadTimerRef.current = null;
        pythonLoadRequestedRef.current = false;
        setPythonStatus('ready');
        startPendingRunRef.current();
        return;
      }
      if (msg.type === 'PYTHON_ERROR') {
        if (pythonLoadTimerRef.current !== null) window.clearTimeout(pythonLoadTimerRef.current);
        pythonLoadTimerRef.current = null;
        const reason = msg.reason || 'Pyodide could not load. Check the network or browser security policy, then retry.';
        discardRunnerFrame();
        setPythonStatus('error', reason);
        setIsRunning(false);
        return;
      }
      if (msg.type !== 'RUN_RESULT' || !runIdRef.current || msg.roomRunId !== runIdRef.current || !Array.isArray(msg.lines)) return;
      setOutput(msg.lines);
      if (msg.done) {
        if (runTimerRef.current !== null) window.clearTimeout(runTimerRef.current);
        runTimerRef.current = null;
        runIdRef.current = null;
        setIsRunning(false);
        const run = pendingRunRef.current;
        pendingRunRef.current = null;
        if (run) void saveLastRun(run.fileName, run.language, msg.lines, run.source);
      }
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [saveLastRun]);

  async function runCode() {
    const active = files.find((f) => f.name === activeFileName) ?? files[0];
    if (!active) {
      setOutput(['There is no active file to run.']);
      return;
    }
    const run = { fileName: active.name, language, source: active.content };
    if ((language === 'Python' || language === 'SQL') && !ENABLE_PYTHON_SQL) {
      setOutput(['Not available yet']);
      return;
    }
    pendingRunRef.current = run;
    setIsRunning(true);
    if (language === 'Python') {
      if (pythonLoadStatusRef.current === 'ready') startPendingRunRef.current();
      else {
        setOutput(['Loading Python... (first time only, about 10 MB)']);
        requestPythonLoad();
      }
      return;
    }
    ensureRunnerFrameRef.current();
    if (frameReadyRef.current) startPendingRunRef.current();
  }

  async function resetOutput() {
    setOutput([]);
    setOutputContext(null);
    lastRunSnapshotRef.current = 'null';
    try {
      const response = await fetch('/api/code/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({ sessionId, lastRun: null }),
      });
      const result = await response.json() as { error?: string; code?: string };
      if (!response.ok) throw new Error(`${result.error || 'Could not clear shared output.'}${result.code ? ` [${result.code}]` : ''}`);
    } catch (error) {
      setShareError(true);
    }
  }

  const chatPanel = (
    <ChatPanel
      sessionId={sessionId}
      currentUserId={currentUserId}
      currentUserName={currentUserName}
      otherUserName={otherUserName}
      initialMessages={initialMessages}
    />
  );

  const videoPanel = (
    <VideoPanel
      sessionId={sessionId}
      mentorName={mentorName}
      mentorAvatarUrl={mentorAvatarUrl}
      sessionTopic={sessionTopic}
      startTime={startTime}
      leaveHref={leaveHref}
      onMentorStart={() => { if (leaveHref === '/dashboard/mentor') void notifyMentorJoined(sessionId); }}
    />
  );

  const editorTabs = (
    <Tabs defaultValue="editor" className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      <div className="border-b border-border bg-white px-3 pt-2">
        <TabsList>
          <TabsTrigger value="editor">Editor</TabsTrigger>
          <TabsTrigger value="notes">Session notes</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="editor" className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden">
        <CodeEditor
          sessionId={sessionId}
          files={files}
          activeFileName={activeFileName}
          onSelectFile={handleSelectFile}
          onCodeChange={handleCodeChange}
          language={language}
          onLanguageChange={handleLanguageChange}
          output={output}
          outputContext={outputContext}
          onResetOutput={resetOutput}
          isRunning={isRunning}
          onRun={runCode}
          onStop={() => stopCode('Stopped by user')}
          shareError={shareError}
          pythonLoadStatus={pythonLoadStatus}
          pythonLoadError={pythonLoadError}
          onRetryPythonLoad={requestPythonLoad}
          syncState={syncState}
          syncError={syncError}
          onRetrySync={retryWorkspaceSync}
        />
      </TabsContent>
      <TabsContent value="notes" className="mt-0 min-h-0 flex-1 overflow-auto bg-white p-6">
        <h2 className="font-display text-lg font-semibold text-foreground">Session notes</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Notes are shared with the other session participant and saved automatically.</p>
        {syncError && <p role="alert" className="mt-3 text-xs text-destructive">Notes sync error: {syncError}</p>}
        {syncState === 'error' && <Button className="mt-3" size="sm" variant="outline" onClick={retryWorkspaceSync}>Retry workspace sync</Button>}
        <Textarea className="mt-4 min-h-64 resize-y font-mono text-sm" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add shared session notes…" aria-label="Shared session notes" />
        <p className="mt-2 text-xs text-muted-foreground">{syncState === 'saving' ? 'Saving…' : syncState === 'error' ? 'Not synced' : syncState === 'connecting' ? 'Connecting…' : 'Saved'}</p>
      </TabsContent>
    </Tabs>
  );

  if (isMobile === null) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
        <p role="status" className="text-sm text-slate-400">Preparing the room…</p>
      </main>
    );
  }

  if (isMobile) {
    return (
      <main className="min-h-screen min-w-0 bg-slate-950 p-2">
        <Tabs defaultValue="editor" className="flex h-[calc(100vh-1rem)] min-h-0 min-w-0 flex-col overflow-hidden">
        <TabsList className="grid w-full shrink-0 grid-cols-3">
          <TabsTrigger value="editor">Code</TabsTrigger>
          <TabsTrigger value="call">Call</TabsTrigger>
          <TabsTrigger value="chat">Private chat</TabsTrigger>
        </TabsList>
        <TabsContent value="editor" className="mt-2 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-800">
          {editorTabs}
        </TabsContent>
        <TabsContent value="call" className="mt-2 min-h-[28rem] min-w-0 flex-1 overflow-hidden rounded-xl">
          {videoPanel}
        </TabsContent>
        <TabsContent value="chat" className="mt-2 min-h-[28rem] min-w-0 flex-1 overflow-hidden rounded-xl border border-slate-800">
          {chatPanel}
        </TabsContent>
        </Tabs>
      </main>
    );
  }

  return (
    <main className="h-screen min-w-0 overflow-hidden bg-slate-950 p-2">
      <div className="grid h-full min-h-0 min-w-0 grid-cols-[260px_220px_minmax(0,1fr)_320px] gap-1.5">
        <section className="min-h-0 min-w-0 overflow-hidden rounded-xl">
          {videoPanel}
        </section>
        <section className="min-h-0 min-w-0 overflow-hidden rounded-xl border border-slate-800">
          <FileExplorer
            files={files}
            activeFile={activeFileName}
            onSelect={handleSelectFile}
          />
        </section>
        <section className="min-h-0 min-w-0 overflow-hidden rounded-xl border border-slate-800">
          {editorTabs}
        </section>
        <section className="min-h-0 min-w-0 overflow-hidden rounded-xl border border-slate-800">
          {chatPanel}
        </section>
      </div>
    </main>
  );
}
