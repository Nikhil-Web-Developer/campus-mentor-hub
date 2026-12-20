'use client';

import { FileCode2, Lock, Play, Terminal } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import type { CodeFile } from '@/lib/types';

const LANGUAGES = ['TypeScript', 'JavaScript', 'Python', 'Java', 'Go', 'SQL'];

interface CodeEditorProps {
  files: CodeFile[];
  activeFileName: string;
  onSelectFile: (name: string) => void;
  language: string;
  onLanguageChange: (lang: string) => void;
  output: string[];
  onRun: () => void;
}

export function CodeEditor({
  files,
  activeFileName,
  onSelectFile,
  language,
  onLanguageChange,
  output,
  onRun,
}: CodeEditorProps) {
  const activeFile = files.find((f) => f.name === activeFileName) ?? files[0];

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      {/* Toolbar */}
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
        <div className="flex min-w-0 items-center gap-2">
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
          <Button size="sm" className="h-8" onClick={onRun}>
            <Play className="mr-1.5 h-3.5 w-3.5" /> Run
          </Button>
        </div>
      </div>

      {/* Editor + output */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <pre className="h-full overflow-auto bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
            <code>{activeFile.content}</code>
          </pre>
          <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-1.5 rounded-md bg-slate-800/90 px-2 py-1 text-[11px] font-medium text-slate-400">
            <Lock className="h-3 w-3" /> Read-only preview — Monaco + Yjs land with the backend
          </div>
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
                <div key={i} className={line.startsWith('✓') ? 'text-emerald-400' : 'text-slate-300'}>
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
