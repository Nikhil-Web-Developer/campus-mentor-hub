'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Lock, MessagesSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useSupabaseClient } from '@/lib/supabase/client';

export interface RoomMessage {
  id: string;
  session_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

interface ChatPanelProps {
  sessionId: string;
  currentUserId: string;
  currentUserName: string;
  otherUserName: string;
  initialMessages: RoomMessage[];
}

type SendState = 'sending' | 'sent' | 'error';
interface ChatMessageView extends RoomMessage {
  sendState?: SendState;
  sendError?: string;
}

function isRoomMessage(value: unknown): value is RoomMessage {
  if (typeof value !== 'object' || value === null) return false;
  const message = value as Record<string, unknown>;
  return (
    typeof message.id === 'string' &&
    typeof message.session_id === 'string' &&
    typeof message.sender_id === 'string' &&
    typeof message.body === 'string' &&
    typeof message.created_at === 'string'
  );
}

function mergeRoomMessage(
  current: ChatMessageView[],
  incoming: RoomMessage
): ChatMessageView[] {
  if (current.some((message) => message.id === incoming.id)) return current;

  const optimistic = current.find(
    (message) =>
      message.id.startsWith('optimistic-') &&
      message.sendState === 'sending' &&
      message.sender_id === incoming.sender_id &&
      message.body === incoming.body &&
      Math.abs(
        new Date(message.created_at).getTime() - new Date(incoming.created_at).getTime()
      ) < 10000
  );

  return [...current.filter((message) => message.id !== optimistic?.id), incoming].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
}

export function ChatPanel({
  sessionId,
  currentUserId,
  currentUserName,
  otherUserName,
  initialMessages,
}: ChatPanelProps) {
  const supabase = useSupabaseClient();
  const [messages, setMessages] = useState<ChatMessageView[]>(initialMessages);
  const [body, setBody] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [realtimeError, setRealtimeError] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages]);

  useEffect(() => {
    let active = true;
    const channel = supabase
      .channel(`room-messages-${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `session_id=eq.${sessionId}`,
        },
        (payload) => {
          const incoming = payload.new;
          if (!isRoomMessage(incoming) || incoming.session_id !== sessionId) return;
          setMessages((current) => mergeRoomMessage(current, incoming));
        }
      )
      .subscribe((status) => {
        if (!active) return;
        if (status === 'SUBSCRIBED') {
          setRealtimeConnected(true);
          setRealtimeError(null);
        } else {
          setRealtimeConnected(false);
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            setRealtimeError('Live updates are unavailable. Reconnecting…');
          }
        }
      });

    const loadMessages = async () => {
      try {
        const res = await fetch(`/api/room/${sessionId}/messages`, {
          cache: 'no-store',
          credentials: 'same-origin',
        });
        const data: { messages?: unknown; error?: string } = await res.json();
        if (!res.ok) throw new Error(data.error ?? `Could not load messages (HTTP ${res.status})`);
        if (!Array.isArray(data.messages)) throw new Error('The server returned an invalid message list.');
        const fetchedMessages: RoomMessage[] = data.messages.filter(isRoomMessage);
        if (fetchedMessages.length !== data.messages.length) {
          throw new Error('The server returned an invalid message list.');
        }
        if (!active) return;

        setLoadError(null);
        setMessages((current) =>
          fetchedMessages.reduce<ChatMessageView[]>(
            (combined, message) => mergeRoomMessage(combined, message),
            current
          )
        );
      } catch (error) {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Could not load room messages.');
        }
      }
    };

    void loadMessages();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [sessionId, supabase]);

  async function sendToServer(
    text: string
  ): Promise<{ message?: RoomMessage; error?: string }> {
    try {
      const res = await fetch(`/api/room/${sessionId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ body: text }),
      });
      const json: { message?: RoomMessage; error?: string } = await res.json();
      if (!res.ok) {
        return { error: json.error || `Message could not be sent (HTTP ${res.status})` };
      }
      if (!json.message) return { error: 'The server did not return the saved message.' };
      return { message: json.message };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : 'The message request failed.',
      };
    }
  }

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = body.trim();
    if (!trimmed) return;

    const optimisticId = `optimistic-${crypto.randomUUID()}`;
    const optimistic: ChatMessageView = {
      id: optimisticId,
      session_id: sessionId,
      sender_id: currentUserId,
      body: trimmed,
      created_at: new Date().toISOString(),
      sendState: 'sending',
    };
    setMessages((current) => [...current, optimistic]);
    setBody('');

    const result = await sendToServer(trimmed);

    setMessages((current) =>
      current.map((message) => {
        if (message.id !== optimisticId) return message;
        if (!result.message) {
          return {
            ...message,
            sendState: 'error',
            sendError: result.error ?? 'The message could not be sent.',
          };
        }
        return { ...result.message, sendState: 'sent' };
      })
    );

    if (result.message) {
      window.setTimeout(() => {
        setMessages((current) =>
          current.map((message) =>
            message.id === result.message?.id
              ? { ...message, sendState: undefined }
              : message
          )
        );
      }, 1500);
    }
  }

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-foreground">
          <MessagesSquare className="h-4 w-4 text-primary" /> Private chat
        </h2>
        <span
          className={cn(
            'flex items-center gap-1 text-xs font-medium',
            realtimeConnected ? 'text-emerald-600' : 'text-muted-foreground'
          )}
        >
          <Lock className="h-3 w-3" /> {realtimeConnected ? 'Live' : 'Connecting'}
        </span>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
        {(loadError || realtimeError) && (
          <p role="alert" className="text-xs text-destructive">
            {loadError ?? realtimeError}
          </p>
        )}
        {messages.map((message) => {
          const isCurrentUser = message.sender_id === currentUserId;
          return (
            <div key={message.id} className="flex flex-col gap-1">
              <div className={cn('flex items-baseline gap-2', isCurrentUser && 'justify-end')}>
                <span className="text-xs font-semibold text-foreground">
                  {isCurrentUser ? currentUserName : otherUserName}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {new Date(message.created_at).toLocaleTimeString([], {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <div
                className={cn(
                  'max-w-[90%] rounded-xl px-3 py-2 text-sm leading-relaxed',
                  isCurrentUser
                    ? 'self-end rounded-tr-sm bg-primary text-primary-foreground'
                    : 'rounded-tl-sm bg-muted text-foreground'
                )}
              >
                {message.body}
              </div>
              {message.sendState && (
                <div className={cn('text-[10px]', isCurrentUser ? 'self-end' : 'text-muted-foreground')}>
                  {message.sendState === 'sending' && 'Sending…'}
                  {message.sendState === 'sent' && 'Sent'}
                  {message.sendState === 'error' && (
                    <span role="alert" className="font-medium text-destructive">
                      Not sent: {message.sendError}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <form className="border-t border-border p-3" onSubmit={handleSend}>
        <div className="flex gap-2">
          <Input
            placeholder="Type a message…"
            aria-label="Message input"
            value={body}
            maxLength={2000}
            onChange={(event) => setBody(event.target.value)}
          />
          <Button type="submit" disabled={!body.trim()}>
            Send
          </Button>
        </div>
      </form>
    </div>
  );
}
