'use client';

import { useEffect, useRef, useState } from 'react';
import { useSupabaseClient } from '@/lib/supabase/client';
import { VideoPanel } from '@/components/room/video-panel';
import { ChatPanel, type RoomMessage } from '@/components/room/chat-panel';
import { CodeEditor } from '@/components/room/code-editor';
import { FileExplorer } from '@/components/room/file-explorer';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { CodeFile } from '@/lib/types';

const LANGUAGES = ['TypeScript', 'JavaScript', 'Python', 'Java', 'Go', 'SQL'] as const;
type RoomLanguage = (typeof LANGUAGES)[number];
const LANGUAGE_SET = new Set<string>(LANGUAGES);

const LANGUAGE_EXTENSIONS: Record<RoomLanguage, string> = {
  TypeScript: 'ts',
  JavaScript: 'js',
  Python: 'py',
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

function getLanguageForFile(fileName: string): RoomLanguage | undefined {
  const extension = fileName.split('.').pop()?.toLowerCase();
  return extension ? EXTENSION_LANGUAGES[extension] : undefined;
}

function fileNameForLanguage(fileName: string, language: RoomLanguage): string {
  const baseName = fileName.replace(/\.[^.]+$/, '');
  return `${baseName}.${LANGUAGE_EXTENSIONS[language]}`;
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
  const supabase = useSupabaseClient();
  const [isMobile, setIsMobile] = useState<boolean | null>(null);
  const [files, setFiles] = useState<CodeFile[]>(sampleFiles);
  const [activeFileName, setActiveFileName] = useState(sampleFiles[0].name);
  const [language, setLanguage] = useState<RoomLanguage>('TypeScript');
  const [output, setOutput] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const channelReadyRef = useRef(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 1023px)');
    const updateIsMobile = () => setIsMobile(mediaQuery.matches);
    updateIsMobile();
    mediaQuery.addEventListener('change', updateIsMobile);
    return () => mediaQuery.removeEventListener('change', updateIsMobile);
  }, []);

  useEffect(() => {
    let active = true;
    channelReadyRef.current = false;
    const channel = supabase.channel(`code-${sessionId}`, {
      config: { broadcast: { self: false } },
    });

    channel
      .on('broadcast', { event: 'code-update' }, ({ payload }) => {
        if (
          !isRecord(payload) ||
          typeof payload.fileName !== 'string' ||
          typeof payload.content !== 'string'
        ) {
          console.warn('Ignoring malformed collaborative code update.');
          return;
        }
        const fileName = payload.fileName;
        const content = payload.content;
        setFiles((prev) =>
          prev.map((file) => (file.name === fileName ? { ...file, content } : file))
        );
      })
      .on('broadcast', { event: 'lang-update' }, ({ payload }) => {
        if (
          !isRecord(payload) ||
          typeof payload.language !== 'string' ||
          !isRoomLanguage(payload.language)
        ) {
          console.warn('Ignoring malformed collaborative language update.');
          return;
        }
        const language = payload.language;
        setLanguage(language);
        const previousFileName = payload.previousFileName;
        const fileName = payload.fileName;
        if (typeof previousFileName === 'string' && typeof fileName === 'string') {
          setFiles((prev) =>
            prev.map((file) =>
              file.name === previousFileName
                ? { ...file, name: fileName, language }
                : file
            )
          );
          setActiveFileName(fileName);
        }
      })
      .on('broadcast', { event: 'output-update' }, ({ payload }) => {
        if (
          !isRecord(payload) ||
          !Array.isArray(payload.lines) ||
          !payload.lines.every((line) => typeof line === 'string')
        ) {
          console.warn('Ignoring malformed collaborative output update.');
          return;
        }
        setOutput(payload.lines.filter((line): line is string => typeof line === 'string'));
      })
      .subscribe((status, error) => {
        if (!active || channelRef.current !== channel) return;
        channelReadyRef.current = status === 'SUBSCRIBED';
        if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && error) {
          console.warn('Collaborative room channel failed:', error.message);
        }
      });

    channelRef.current = channel;
    return () => {
      active = false;
      if (channelRef.current === channel) {
        channelReadyRef.current = false;
        channelRef.current = null;
      }
      void supabase.removeChannel(channel).catch((error: unknown) => {
        console.warn(
          'Could not clean up the collaborative room channel:',
          error instanceof Error ? error.message : 'Unknown cleanup error.'
        );
      });
    };
  }, [sessionId, supabase]);

  function sendBroadcast(event: string, payload: Record<string, unknown>) {
    const channel = channelRef.current;
    if (!channel || !channelReadyRef.current) return;

    void channel
      .send({ type: 'broadcast', event, payload })
      .then((status) => {
        if (status !== 'ok') console.warn(`Collaborative ${event} broadcast was ${status}.`);
      })
      .catch((error: unknown) => {
        console.warn(
          `Could not send collaborative ${event} update:`,
          error instanceof Error ? error.message : 'Unknown broadcast error.'
        );
      });
  }

  function handleCodeChange(newContent: string) {
    setFiles((prev) =>
      prev.map((f) =>
        f.name === activeFileName ? { ...f, content: newContent } : f
      )
    );
    sendBroadcast('code-update', { fileName: activeFileName, content: newContent });
  }

  function handleSelectFile(fileName: string) {
    setActiveFileName(fileName);
    const fileLanguage = getLanguageForFile(fileName);
    if (!fileLanguage) return;

    setLanguage(fileLanguage);
    setFiles((prev) =>
      prev.map((file) => (file.name === fileName ? { ...file, language: fileLanguage } : file))
    );
    sendBroadcast('lang-update', {
      language: fileLanguage,
      previousFileName: fileName,
      fileName,
    });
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
          ? { ...file, name: nextFileName, language: nextLanguage }
          : file
      )
    );
    sendBroadcast('lang-update', {
      language: nextLanguage,
      previousFileName: activeFileName,
      fileName: nextFileName,
    });
  }

  async function runCode() {
    const active = files.find((f) => f.name === activeFileName) ?? files[0];
    if (!active) {
      setOutput(['There is no active file to run.']);
      return;
    }

    setIsRunning(true);
    setOutput([`$ running ${active.name} (${language})…`]);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 20_000);

    try {
      const res = await fetch('/api/code/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ language, code: active.content }),
      });
      const data: { lines?: unknown; error?: unknown } = await res.json();
      const returnedLines = Array.isArray(data.lines)
        ? data.lines.filter((line): line is string => typeof line === 'string')
        : [];
      const hasValidLines =
        Array.isArray(data.lines) && returnedLines.length === data.lines.length;
      const resultLines = res.ok && hasValidLines
        ? returnedLines
        : [
            typeof data.error === 'string'
              ? data.error
              : 'The code execution service returned an invalid response.',
          ];

      setOutput(resultLines);
      sendBroadcast('output-update', { lines: resultLines });
    } catch (error) {
      const message =
        error instanceof DOMException && error.name === 'AbortError'
          ? 'Code execution timed out. Please try again.'
          : 'Could not reach the code execution service.';
      setOutput([message]);
    } finally {
      window.clearTimeout(timeoutId);
      setIsRunning(false);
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
    />
  );

  const editorTabs = (
    <Tabs defaultValue="editor" className="flex h-full min-w-0 flex-col">
      <div className="border-b border-border bg-white px-3 pt-2">
        <TabsList>
          <TabsTrigger value="editor">Editor</TabsTrigger>
          <TabsTrigger value="notes">Session notes</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="editor" className="mt-0 min-h-0 flex-1">
        <CodeEditor
          files={files}
          activeFileName={activeFileName}
          onSelectFile={handleSelectFile}
          onCodeChange={handleCodeChange}
          language={language}
          onLanguageChange={handleLanguageChange}
          output={output}
          isRunning={isRunning}
          onRun={runCode}
        />
      </TabsContent>
      <TabsContent value="notes" className="mt-0 min-h-0 flex-1 overflow-auto bg-white p-6">
        <h2 className="font-display text-lg font-semibold text-foreground">Session notes</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Live collaborative editor and private chat are active for this session.
        </p>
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
        <Tabs defaultValue="editor" className="flex min-h-[calc(100vh-1rem)] min-w-0 flex-col">
        <TabsList className="grid w-full shrink-0 grid-cols-3">
          <TabsTrigger value="editor">Code</TabsTrigger>
          <TabsTrigger value="call">Call</TabsTrigger>
          <TabsTrigger value="chat">Private chat</TabsTrigger>
        </TabsList>
        <TabsContent value="editor" className="mt-2 min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border border-slate-800">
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
