'use client';

import { Button } from '@/components/ui/button';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/nextjs';
import { VideoPanel } from '@/components/room/video-panel';
import { ChatPanel, type RoomMessage } from '@/components/room/chat-panel';
import { CodeEditor } from '@/components/room/code-editor';
import { FileExplorer } from '@/components/room/file-explorer';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import type { CodeFile } from '@/lib/types';

const LANGUAGES = ['TypeScript', 'JavaScript', 'Python', 'C++', 'Java', 'Go', 'SQL'] as const;
type RoomLanguage = (typeof LANGUAGES)[number];
interface LastRun {
  runId: string;
  fileName: string;
  language: RoomLanguage;
  lines: string[];
  ranBy?: string;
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
  return { runId: value.runId, fileName: value.fileName, language: value.language, lines: value.lines, ranBy: typeof value.ranBy === 'string' ? value.ranBy : undefined };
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
  executionProvider: string;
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
  executionProvider,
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
  const [outputContext, setOutputContext] = useState<{ fileName: string; language: string } | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const runFrameRef = useRef<HTMLIFrameElement | null>(null);
  const runTimerRef = useRef<number | null>(null);
  const runIdRef = useRef<string | null>(null);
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
          setOutputContext(workspace.lastRun ? { fileName: workspace.lastRun.fileName, language: workspace.lastRun.language } : null);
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
  }, [isLoaded, isSignedIn, sessionId, workspaceRetryVersion]);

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

  function stopCode(message = 'Stopped: took longer than 10 seconds') {
    if (runTimerRef.current !== null) window.clearTimeout(runTimerRef.current);
    runTimerRef.current = null;
    runFrameRef.current?.remove();
    runFrameRef.current = null;
    runIdRef.current = null;
    setIsRunning(false);
    if (message) void saveLastRun(activeFileName, language, [message]);
  }

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      const msg = event.data as { roomRunId?: string; lines?: string[]; done?: boolean };
      if (!runIdRef.current || msg?.roomRunId !== runIdRef.current || !Array.isArray(msg.lines)) return;
      if (msg.done) {
        if (runTimerRef.current !== null) window.clearTimeout(runTimerRef.current);
        runTimerRef.current = null;
        runFrameRef.current?.remove();
        runFrameRef.current = null;
        runIdRef.current = null;
        setIsRunning(false);
        const active = files.find((f) => f.name === activeFileName) ?? files[0];
        if (active) void saveLastRun(active.name, language, msg.lines);
      }
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [files, activeFileName, language]);

  async function runCode() {
    const active = files.find((f) => f.name === activeFileName) ?? files[0];
    if (!active) {
      setOutput(['There is no active file to run.']);
      return;
    }

    setIsRunning(true);
    const runId = crypto.randomUUID();
    runIdRef.current = runId;
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.title = 'Isolated code runner';
    frame.style.display = 'none';
    const payload = JSON.stringify({ runId, language, code: active.content });
    frame.srcdoc = `<script>const p=${payload};let lines=[],size=0;function add(x){let s=String(x);if(size>=102400)return;if(size+s.length>102400){s=s.slice(0,102400-size);lines.push(s);lines.push('(output truncated)');size=102400;return}size+=s.length;lines.push(s)};function finish(){parent.postMessage({roomRunId:p.runId,lines:lines.length?lines:['Executed with no output.'],done:true},'*')}window.addEventListener('error',e=>{add('Error: '+(e.message||'Uncaught error'));finish()});if(p.language==='Python'){add('Loading Python...');parent.postMessage({roomRunId:p.runId,lines,done:false},'*');(async()=>{try{importScripts('https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js');const py=await loadPyodide();let out='';py.setStdout({batched:s=>out+=s+'\\n'});py.setStderr({batched:s=>add('Error: '+s)});await py.runPythonAsync(p.code);if(out)add(out.trimEnd());finish()}catch(e){add('Error: '+e);finish()}})()}else if(p.language==='SQL'){(async()=>{try{importScripts('/sql-wasm.js');const SQL=await initSqlJs({locateFile:f=>'/'+f});const db=new SQL.Database();const results=db.exec(p.code);for(const r of results){add(r.columns.join(' | '));for(const row of r.values)add(row.join(' | '))}finish()}catch(e){add('Error: '+e);finish()}})()}else{const log=(label)=>(...a)=>add((label?label+': ':'')+a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' '));console.log=log('');console.warn=log('Warning');console.error=log('Error');try{let code=p.code;if(p.language==='TypeScript'){const ts=await import('/_next/static/chunks/typescript.js').catch(()=>null);if(!ts)throw Error('TypeScript transpiler unavailable');code=ts.transpileModule(code,{reportDiagnostics:true}).outputText}new Function(code)();finish()}catch(e){add('Error: '+(e&&e.stack||e));finish()}}</script>`;
    runFrameRef.current = frame;
    document.body.appendChild(frame);
    runTimerRef.current = window.setTimeout(() => stopCode(), 10_000);
  }

  async function saveLastRun(fileName: string, runLanguage: string, lines: string[]) {
    const capped = lines.join('\n').slice(0, 102400).split('\n');
    if (lines.join('\n').length > 102400) capped.push('(output truncated)');
    const lastRun: LastRun = { runId: crypto.randomUUID(), fileName, language: runLanguage as RoomLanguage, lines: capped, ranBy: currentUserName };
    setOutput(lines);
    setOutputContext({ fileName, language: runLanguage });
    lastRunSnapshotRef.current = lastRun.runId;
    try {
      const response = await fetch(`/api/room/${sessionId}/workspace`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ lastRun }),
      });
      const result = await response.json() as { error?: string; code?: string };
      if (!response.ok) throw new Error(`${result.error || 'Could not share the last run.'}${result.code ? ` [${result.code}]` : ''}`);
    } catch (error) {
      setSyncState('error');
      setSyncError(error instanceof Error ? error.message : 'Could not share the last run.');
    }
  }

  async function resetOutput() {
    setOutput([]);
    setOutputContext(null);
    lastRunSnapshotRef.current = 'null';
    try {
      const response = await fetch(`/api/room/${sessionId}/workspace`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ lastRun: null }),
      });
      const result = await response.json() as { error?: string; code?: string };
      if (!response.ok) throw new Error(`${result.error || 'Could not clear shared output.'}${result.code ? ` [${result.code}]` : ''}`);
    } catch (error) {
      setSyncState('error');
      setSyncError(error instanceof Error ? error.message : 'Could not clear shared output.');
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
          syncState={syncState}
          syncError={syncError}
          onRetrySync={retryWorkspaceSync}
          executionProvider={executionProvider}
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
