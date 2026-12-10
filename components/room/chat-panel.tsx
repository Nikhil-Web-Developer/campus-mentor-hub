'use client';

import { MessagesSquare, Lock } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { ChatMessage } from '@/lib/types';

interface ChatPanelProps {
  messages: ChatMessage[];
  mentorName: string;
  studentName: string;
}

export function ChatPanel({ messages, mentorName, studentName }: ChatPanelProps) {
  const nameOf = (m: ChatMessage) => (m.role === 'mentor' ? mentorName : studentName);

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-foreground">
          <MessagesSquare className="h-4 w-4 text-primary" /> Private chat
        </h2>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Lock className="h-3 w-3" /> End-to-end
        </span>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.map((m) => (
          <div key={m.id} className="flex flex-col gap-1">
            <div className="flex items-baseline gap-2">
              <span className="text-xs font-semibold text-foreground">{nameOf(m)}</span>
              <span className="text-[10px] text-muted-foreground">{m.time}</span>
            </div>
            <div
              className={cn(
                'max-w-[90%] rounded-xl px-3 py-2 text-sm leading-relaxed',
                m.role === 'mentor'
                  ? 'rounded-tl-sm bg-muted text-foreground'
                  : 'self-end rounded-tr-sm bg-primary text-primary-foreground'
              )}
            >
              {m.text}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-border p-3">
        <Input placeholder="Type a message…" disabled aria-label="Message input" />
        <p className="mt-2 text-center text-[11px] leading-relaxed text-muted-foreground">
          Live messaging activates once the session backend is connected. Messages shown are
          sample history.
        </p>
      </div>
    </div>
  );
}
