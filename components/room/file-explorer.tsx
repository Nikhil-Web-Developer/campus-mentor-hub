'use client';

import { Folder, FolderOpen, FileCode2, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CodeFile } from '@/lib/types';

interface FileExplorerProps {
  files: CodeFile[];
  activeFile: string;
  onSelect: (name: string) => void;
}

export function FileExplorer({ files, activeFile, onSelect }: FileExplorerProps) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <Folder className="h-3.5 w-3.5" /> Files
        </span>
        <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <Lock className="h-3 w-3" /> Shared
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        <div className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground">
          <FolderOpen className="h-3.5 w-3.5 text-warning" /> project
        </div>
        {files.map((f) => (
          <button
            key={f.name}
            onClick={() => onSelect(f.name)}
            className={cn(
              'flex w-full items-center gap-2 rounded-md px-2 py-1.5 pl-6 text-left text-xs transition-colors',
              activeFile === f.name
                ? 'bg-primary/10 font-medium text-primary'
                : 'text-foreground hover:bg-muted'
            )}
          >
            <FileCode2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{f.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
