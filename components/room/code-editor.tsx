'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { FileCode2, Play, Square, Terminal, Users } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import type { CodeFile } from '@/lib/types';

const LANGUAGES = ['TypeScript', 'JavaScript', 'Python', 'C++', 'Java', 'Go', 'SQL'] as const;
const ENABLE_PYTHON_SQL = false;
const ENABLED_LANGUAGES = new Set(['TypeScript', 'JavaScript', ...(ENABLE_PYTHON_SQL ? ['Python', 'SQL'] : [])]);
const DEFAULT_EDITOR_PERCENT = 65;
const MIN_PANEL_HEIGHT = 120;

interface CodeEditorProps {
  sessionId: string;
  files: CodeFile[];
  activeFileName: string;
  onSelectFile: (name: string) => void;
  onCodeChange: (newContent: string) => void;
  language: string;
  onLanguageChange: (lang: string) => void;
  output: string[];
  outputContext: { fileName: string; language: string; ranBy?: string } | null;
  onResetOutput: () => void;
  isRunning: boolean;
  onRun: () => void | Promise<void>;
  onStop: () => void;
  shareError: boolean;
  pythonLoadStatus: 'idle' | 'loading' | 'ready' | 'error';
  pythonLoadError: string | null;
  onRetryPythonLoad: () => void;
  syncState: 'connecting' | 'synced' | 'saving' | 'error';
  syncError: string | null;
  onRetrySync: () => void;
}

export function CodeEditor({
  sessionId,
  files,
  activeFileName,
  onSelectFile,
  onCodeChange,
  language,
  onLanguageChange,
  output,
  outputContext,
  onResetOutput,
  isRunning,
  onRun,
  onStop,
  shareError,
  pythonLoadStatus,
  pythonLoadError,
  onRetryPythonLoad,
  syncState,
  syncError,
  onRetrySync,
}: CodeEditorProps) {
  const activeFile = files.find((f) => f.name === activeFileName) ?? files[0];
  const layoutRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startY: number; startEditorPercent: number } | null>(null);
  const restoreEditorPercentRef = useRef<number | null>(null);
  const [editorPercent, setEditorPercent] = useState(DEFAULT_EDITOR_PERCENT);
  const [heightLoaded, setHeightLoaded] = useState(false);
  const [outputExpanded, setOutputExpanded] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(`room-workspace-editor-percent:${sessionId}`);
    if (saved) {
      const parsed = Number(saved);
      if (Number.isFinite(parsed)) setEditorPercent(parsed);
    }
    setHeightLoaded(true);
  }, [sessionId]);

  useEffect(() => {
    if (heightLoaded) {
      window.localStorage.setItem(`room-workspace-editor-percent:${sessionId}`, String(editorPercent));
    }
  }, [editorPercent, heightLoaded, sessionId]);

  useEffect(() => {
    const element = layoutRef.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      setEditorPercent((current) => clampEditorPercent(current));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function clampEditorPercent(percent: number) {
    const containerHeight = layoutRef.current?.clientHeight ?? 0;
    if (containerHeight <= MIN_PANEL_HEIGHT * 2) return 50;
    const minPercent = ((MIN_PANEL_HEIGHT + 3) / containerHeight) * 100;
    return Math.round(Math.max(minPercent, Math.min(percent, 100 - minPercent)) * 10) / 10;
  }

  function handleResizePointerDown(event: PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    dragRef.current = { pointerId: event.pointerId, startY: event.clientY, startEditorPercent: editorPercent };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleResizePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const containerHeight = layoutRef.current?.clientHeight ?? 1;
    setEditorPercent(clampEditorPercent(drag.startEditorPercent + ((event.clientY - drag.startY) / containerHeight) * 100));
  }

  function handleResizePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function toggleOutputExpanded() {
    if (outputExpanded) {
      setEditorPercent(restoreEditorPercentRef.current ?? DEFAULT_EDITOR_PERCENT);
      restoreEditorPercentRef.current = null;
      setOutputExpanded(false);
      return;
    }
    restoreEditorPercentRef.current = editorPercent;
    setEditorPercent(clampEditorPercent(30));
    setOutputExpanded(true);
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-slate-950">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <FileCode2 className="h-4 w-4 shrink-0 text-primary" />
          <Select value={activeFileName} onValueChange={onSelectFile}>
            <SelectTrigger className="h-8 w-40 text-xs sm:w-44">
              <SelectValue placeholder="Select file" />
            </SelectTrigger>
            <SelectContent>
              {files.map((f) => (
                <SelectItem key={f.name} value={f.name}>
                  {f.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          <Select value={language} onValueChange={onLanguageChange}>
            <SelectTrigger className="h-8 w-28 text-xs sm:w-36">
              <SelectValue placeholder="Language" />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((l) => (
                <SelectItem key={l} value={l} disabled={!ENABLED_LANGUAGES.has(l)} className={!ENABLED_LANGUAGES.has(l) ? 'text-muted-foreground' : undefined}>
                  {!ENABLED_LANGUAGES.has(l) ? `${l} (Not available yet)` : l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isRunning ? <Button size="sm" variant="destructive" className="h-8" onClick={onStop}><Square className="mr-1.5 h-3.5 w-3.5" />Stop</Button> : <Button size="sm" className="h-8" onClick={onRun} disabled={!ENABLED_LANGUAGES.has(language)} title={!ENABLED_LANGUAGES.has(language) ? 'Not available yet' : undefined}>
            <Play className="mr-1.5 h-3.5 w-3.5" />
            Run
          </Button>}
          {!ENABLED_LANGUAGES.has(language) && <span className="text-[11px] text-slate-500">Not available yet</span>}
          <div className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 text-[11px] font-medium ${syncState === 'error' ? 'border-red-700/50 bg-red-950 text-red-300' : 'border-emerald-700/50 bg-emerald-950 text-emerald-300'}`} role="status">
            <Users className="h-3 w-3" /> {syncState === 'connecting' ? 'Connecting…' : syncState === 'saving' ? 'Syncing…' : syncState === 'error' ? 'Sync error' : 'Synced'}
          </div>
        </div>
      </div>

      {syncError && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-destructive/30 bg-destructive/5 px-3 py-2">
          <p role="alert" className="text-xs text-destructive">Workspace sync error: {syncError}</p>
          <Button size="sm" variant="outline" onClick={onRetrySync}>Retry workspace sync</Button>
        </div>
      )}

      <div ref={layoutRef} className="flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-950">
        <div className="flex min-h-[120px] flex-col overflow-hidden bg-slate-950" style={{ flex: `0 0 calc(${editorPercent}% - 3px)` }}>
          <textarea
            value={activeFile.content}
            onChange={(e) => onCodeChange(e.target.value)}
            spellCheck={false}
            placeholder="// Start coding collaboratively..."
            className="h-full min-h-0 w-full flex-1 resize-none bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:outline-none"
          />
        </div>

        <div
          role="separator"
          aria-label="Resize code editor and output panel"
          aria-orientation="horizontal"
          onPointerDown={handleResizePointerDown}
          onPointerMove={handleResizePointerMove}
          onPointerUp={handleResizePointerUp}
          onPointerCancel={handleResizePointerUp}
          onDoubleClick={() => { setEditorPercent(DEFAULT_EDITOR_PERCENT); setOutputExpanded(false); restoreEditorPercentRef.current = null; }}
          className="z-10 h-1.5 shrink-0 touch-none cursor-row-resize border-y border-slate-800 bg-slate-700 transition-colors hover:bg-sky-500 active:bg-sky-400"
        />
        <div className="flex min-h-[120px] flex-col overflow-hidden bg-slate-950" style={{ flex: `0 0 calc(${100 - editorPercent}% - 3px)` }}>
          <div className="flex h-[34px] items-center justify-between gap-2 border-b border-slate-800 px-3">
            <Terminal className="h-3.5 w-3.5 text-slate-400" />
            <span className="mr-auto text-xs font-medium text-slate-400">Output</span>
            <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-slate-300 hover:text-white" onClick={() => { onResetOutput(); setEditorPercent(DEFAULT_EDITOR_PERCENT); setOutputExpanded(false); restoreEditorPercentRef.current = null; }}>Reset</Button>
            <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-slate-300 hover:text-white" aria-expanded={outputExpanded} onClick={toggleOutputExpanded}>{outputExpanded ? 'Restore' : 'Expand'}</Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3 font-mono text-xs leading-relaxed">
            {pythonLoadStatus === 'loading' && <p className="mb-2 text-sky-300" role="status">Loading Python... (first time only, about 10 MB)</p>}
            {pythonLoadError && <div className="mb-2 flex flex-wrap items-center gap-2 font-sans text-[11px] text-amber-300" role="alert"><span>{pythonLoadError}</span><Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" onClick={onRetryPythonLoad}>Retry</Button></div>}
            {outputContext && <p className="mb-2 font-sans text-[11px] text-slate-500">Last run: {outputContext.fileName} · {outputContext.language}{outputContext.ranBy ? ` · ${outputContext.ranBy}` : ''}</p>}
            {shareError && <p className="mb-2 font-sans text-[11px] text-amber-400" role="status">Could not share output</p>}
            {output.length === 0 ? (
              <p className="text-slate-500">Run the file to see its output here.</p>
            ) : (
              output.map((line, i) => (
                <div
                  key={i}
                  className={`whitespace-pre-wrap break-words ${
                    line.startsWith('✓') ? 'text-emerald-400' : 'text-slate-300'
                  }`}
                >
                  {line}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
