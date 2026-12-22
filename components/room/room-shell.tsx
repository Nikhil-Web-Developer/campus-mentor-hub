'use client';

import { useEffect, useRef, useState } from 'react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { useSupabaseClient } from '@/lib/supabase/client';
import { VideoPanel } from '@/components/room/video-panel';
import { ChatPanel, type RoomMessage } from '@/components/room/chat-panel';
import { CodeEditor } from '@/components/room/code-editor';
import { FileExplorer } from '@/components/room/file-explorer';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { CodeFile } from '@/lib/types';

const sampleFiles: CodeFile[] = [
  {
    name: 'session.ts',
    language: 'TypeScript',
    content: '// Start coding collaboratively here...\n',
  },
];

interface RoomShellProps {
  sessionId: string;
  currentUserId: string;
  currentUserName: string;
  otherUserName: string;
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
  sessionTopic,
  startTime,
  leaveHref,
  initialMessages,
}: RoomShellProps) {
  const supabase = useSupabaseClient();
  const [isMobile, setIsMobile] = useState(false);
  const [files, setFiles] = useState<CodeFile[]>(sampleFiles);
  const [activeFileName, setActiveFileName] = useState(sampleFiles[0].name);
  const [language, setLanguage] = useState('TypeScript');
  const [output, setOutput] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const updateIsMobile = () => setIsMobile(mediaQuery.matches);
    updateIsMobile();
    mediaQuery.addEventListener('change', updateIsMobile);
    return () => mediaQuery.removeEventListener('change', updateIsMobile);
  }, []);

  useEffect(() => {
    const channel = supabase.channel(`code-${sessionId}`, {
      config: { broadcast: { self: false } },
    });

    channel
      .on('broadcast', { event: 'code-update' }, ({ payload }) => {
        if (!payload?.fileName || typeof payload.content !== 'string') return;
        setFiles((prev) =>
          prev.map((f) =>
            f.name === payload.fileName ? { ...f, content: payload.content } : f
          )
        );
      })
      .on('broadcast', { event: 'lang-update' }, ({ payload }) => {
        if (typeof payload?.language === 'string') {
          setLanguage(payload.language);
        }
      })
      .on('broadcast', { event: 'output-update' }, ({ payload }) => {
        if (Array.isArray(payload?.lines)) {
          setOutput(payload.lines);
        }
      })
      .subscribe();

    channelRef.current = channel;
    return () => {
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [sessionId, supabase]);

  function handleCodeChange(newContent: string) {
    setFiles((prev) =>
      prev.map((f) =>
        f.name === activeFileName ? { ...f, content: newContent } : f
      )
    );
    void channelRef.current?.send({
      type: 'broadcast',
      event: 'code-update',
      payload: { fileName: activeFileName, content: newContent },
    });
  }

  function handleLanguageChange(newLang: string) {
    setLanguage(newLang);
    void channelRef.current?.send({
      type: 'broadcast',
      event: 'lang-update',
      payload: { language: newLang },
    });
  }

  async function handleRunCode() {
    const active = files.find((f) => f.name === activeFileName) ?? files[0];
    setIsRunning(true);
    setOutput([`$ running ${active.name} (${language})…`]);

    try {
      const res = await fetch('/api/code/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, code: active.content }),
      });
      const data = await res.json();
      const resultLines: string[] = res.ok
        ? data.lines
        : [`Error: ${data.error ?? 'Execution failed'}`];

      setOutput(resultLines);
      void channelRef.current?.send({
        type: 'broadcast',
        event: 'output-update',
        payload: { lines: resultLines },
      });
    } catch {
      setOutput(['Error: Could not reach execution server']);
    } finally {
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
          onSelectFile={setActiveFileName}
          onCodeChange={handleCodeChange}
          language={language}
          onLanguageChange={handleLanguageChange}
          output={output}
          isRunning={isRunning}
          onRun={handleRunCode}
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

  if (isMobile) {
    return (
      <main className="min-h-screen space-y-3 bg-slate-950 p-3">
        <div className="h-[28rem] overflow-hidden rounded-xl">{videoPanel}</div>
        <div className="h-[26rem] overflow-hidden rounded-xl border border-slate-800">{chatPanel}</div>
        <div className="h-[32rem] min-w-0 overflow-hidden rounded-xl border border-slate-800">{editorTabs}</div>
      </main>
    );
  }

  return (
    <div className="flex h-screen min-w-0 flex-col bg-slate-950">
      <PanelGroup direction="horizontal" className="min-h-0 min-w-0 flex-1 gap-1.5 p-1.5">
        <Panel defaultSize={30} minSize={20} className="min-w-0">
          <PanelGroup direction="vertical" className="min-h-0 min-w-0 gap-1.5">
            <Panel defaultSize={62} minSize={30}>
              <div className="h-full overflow-hidden rounded-xl">{videoPanel}</div>
            </Panel>
            <PanelResizeHandle className="h-1.5 w-full rounded-full bg-slate-800 transition-colors hover:bg-slate-600" />
            <Panel defaultSize={38} minSize={20}>
              <div className="h-full overflow-hidden rounded-xl border border-slate-800">{chatPanel}</div>
            </Panel>
          </PanelGroup>
        </Panel>
        <PanelResizeHandle className="h-full w-1.5 rounded-full bg-slate-800 transition-colors hover:bg-slate-600" />
        <Panel defaultSize={70} minSize={40} className="min-w-0">
          <div className="flex h-full min-w-0 gap-1.5">
            <div className="w-48 shrink-0 overflow-hidden rounded-xl border border-slate-800 md:w-52">
              <FileExplorer
                files={files}
                activeFile={activeFileName}
                onSelect={setActiveFileName}
              />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden rounded-xl border border-slate-800">
              {editorTabs}
            </div>
          </div>
        </Panel>
      </PanelGroup>
    </div>
  );
}
