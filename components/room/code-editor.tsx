'use client';

import { FileCode2, Play, Terminal, Users } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import type { CodeFile } from '@/lib/types';

const LANGUAGES = ['TypeScript', 'JavaScript', 'Python', 'Java', 'Go', 'SQL'];

interface CodeEditorProps {
  files: CodeFile[];
  activeFileName: string;
  onSelectFile: (name: string) => void;
  onCodeChange: (newContent: string) => void;
  language: string;
  onLanguageChange: (lang: string) => void;
  output: string[];
  isRunning: boolean;
  onRun: () => void | Promise<void>;
}

export function CodeEditor({
  files,
  activeFileName,
  onSelectFile,
  onCodeChange,
  language,
  onLanguageChange,
  output,
  isRunning,
  onRun,
}: CodeEditorProps) {
  const activeFile = files.find((f) => f.name === activeFileName) ?? files[0];

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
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
                <SelectItem key={l} value={l}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button size="sm" className="h-8" onClick={onRun} disabled={isRunning}>
            <Play className="mr-1.5 h-3.5 w-3.5" />
            {isRunning ? 'Running...' : 'Run'}
          </Button>
          <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-emerald-700/50 bg-emerald-950 px-2 py-1 text-[11px] font-medium text-emerald-300">
            <Users className="h-3 w-3" /> Live Collaborative Sync
          </div>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-hidden">
          <textarea
            value={activeFile.content}
            onChange={(e) => onCodeChange(e.target.value)}
            spellCheck={false}
            placeholder="// Start coding collaboratively..."
            className="h-full w-full resize-none bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:outline-none"
          />
        </div>

        <div className="h-40 shrink-0 border-t border-border bg-slate-950">
          <div className="flex items-center gap-2 border-b border-slate-800 px-3 py-1.5">
            <Terminal className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-xs font-medium text-slate-400">Output</span>
          </div>
          <div className="h-[calc(10rem-2rem)] overflow-y-auto p-3 font-mono text-xs leading-relaxed">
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
