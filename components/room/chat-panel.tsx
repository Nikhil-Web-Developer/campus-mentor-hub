'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/nextjs';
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
  incomingMessages: ChatMessageView[]
): ChatMessageView[] {
  const merged = new Map(current.map((message) => [message.id, message]));

  for (const incoming of incomingMessages) {
    merged.set(incoming.id, {
      ...merged.get(incoming.id),
      ...incoming,
      sendState: incoming.sendState ?? merged.get(incoming.id)?.sendState,
    });
  }

  return Array.from(merged.values()).sort(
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
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [messages, setMessages] = useState<ChatMessageView[]>(() =>
    mergeRoomMessage([], initialMessages)
  );
  const [participantNames, setParticipantNames] = useState<Record<string, string>>(() => ({
    [currentUserId]: currentUserName,
  }));
  const [body, setBody] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [realtimeError, setRealtimeError] = useState<string | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'live' | 'failed'>(
    'connecting'
  );
  const scrollRef = useRef<HTMLDivElement>(null);
  const sendingIdsRef = useRef(new Set<string>());

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages]);

  useEffect(() => {
    let active = true;
    let loadInFlight = false;
    let subscriptionStarted = false;
    let pollTimer: number | null = null;
    let tokenRefreshTimer: number | null = null;
    let loadController: AbortController | null = null;
    setRealtimeStatus('connecting');
    setRealtimeError(null);

    const startPolling = () => {
      if (pollTimer !== null) return;
      pollTimer = window.setInterval(() => {
        // Keep polling even when Realtime subscribes: Clerk JWT/RLS issues can
        // produce a successful subscription without delivering row changes.
        void loadMessages();
      }, 2000);
    };
    const stopPolling = () => {
      if (pollTimer === null) return;
      window.clearInterval(pollTimer);
      pollTimer = null;
    };

    const loadMessages = async () => {
      if (loadInFlight) return;
      loadInFlight = true;
      const controller = new AbortController();
      loadController = controller;
      try {
        const res = await fetch(`/api/room/${sessionId}/messages`, {
          cache: 'no-store',
          credentials: 'same-origin',
          signal: controller.signal,
        });
        const data: {
          messages?: unknown;
          participantNames?: unknown;
          error?: string;
        } = await res.json();
        if (!res.ok) throw new Error(data.error ?? `Could not load messages (HTTP ${res.status})`);
        if (!Array.isArray(data.messages)) throw new Error('The server returned an invalid message list.');
        const fetchedMessages: RoomMessage[] = data.messages.filter(isRoomMessage);
        if (fetchedMessages.length !== data.messages.length) {
          throw new Error('The server returned an invalid message list.');
        }
        if (!active) return;

        setLoadError(null);
        if (typeof data.participantNames === 'object' && data.participantNames !== null) {
          const names = Object.fromEntries(
            Object.entries(data.participantNames).filter(
              (entry): entry is [string, string] => typeof entry[1] === 'string'
            )
          );
          setParticipantNames(names);
        }
        setMessages((current) => mergeRoomMessage(current, fetchedMessages));
      } catch (error) {
        if (active && !controller.signal.aborted) {
          setLoadError(error instanceof Error ? error.message : 'Could not load room messages.');
          startPolling();
        }
      } finally {
        loadInFlight = false;
        if (loadController === controller) loadController = null;
      }
    };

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
          if (!isRoomMessage(payload?.new)) {
            console.warn('Ignoring malformed room-message Realtime payload.');
            return;
          }
          const incoming = payload.new;
          if (incoming.session_id !== sessionId) return;
          setMessages((current) => mergeRoomMessage(current, [incoming]));
        }
      );

    const subscribeToMessages = async () => {
      if (!isLoaded) {
        setRealtimeStatus('connecting');
        startPolling();
        return;
      }
      if (!isSignedIn) {
        const reason = 'Sign in to enable live message updates.';
        setRealtimeStatus('failed');
        setRealtimeError(reason);
        startPolling();
        return;
      }

      try {
        const token = await getToken({ skipCache: true });
        if (!active) return;
        if (!token) {
          setRealtimeStatus('failed');
          setRealtimeError('Clerk session token is unavailable.');
          startPolling();
          return;
        }
        await supabase.realtime.setAuth(token);
        if (!active) return;

        if (!subscriptionStarted) {
          subscriptionStarted = true;
          channel.subscribe((status, error) => {
            if (!active) return;
            if (status === 'SUBSCRIBED') {
              setRealtimeStatus('live');
              setRealtimeError(null);
              stopPolling();
              return;
            }
            startPolling();
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
              const reason = error?.message ?? `Realtime subscription ${status.toLowerCase()}.`;
              console.error('Room messages Realtime subscription failed:', reason);
              setRealtimeStatus('failed');
              setRealtimeError(reason);
            } else {
              setRealtimeStatus('connecting');
            }
          });
        }
      } catch (error) {
        if (!active) return;
        const reason =
          error instanceof Error ? error.message : 'Could not authenticate the Realtime subscription.';
        console.error('Room messages Realtime setup failed:', reason);
        setRealtimeStatus('failed');
        setRealtimeError(reason);
        startPolling();
      }
    };

    void loadMessages();
    void subscribeToMessages();
    if (isLoaded && isSignedIn) {
      tokenRefreshTimer = window.setInterval(() => {
        void subscribeToMessages();
      }, 45_000);
    }
    return () => {
      active = false;
      stopPolling();
      loadController?.abort();
      if (tokenRefreshTimer !== null) window.clearInterval(tokenRefreshTimer);
      void supabase.removeChannel(channel);
    };
  }, [getToken, isLoaded, isSignedIn, sessionId, supabase]);

  async function sendToServer(
    text: string,
    id: string
  ): Promise<{ message?: RoomMessage; error?: string }> {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(`/api/room/${sessionId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        signal: controller.signal,
        body: JSON.stringify({ id, body: text }),
      });
      const responseText = await res.text();
      let json: { message?: RoomMessage; error?: string } = {};
      try {
        json = JSON.parse(responseText) as { message?: RoomMessage; error?: string };
      } catch {
        if (!res.ok) return { error: responseText.trim() || `Message could not be sent (HTTP ${res.status})` };
        return { error: 'The server returned an invalid response while sending the message.' };
      }
      if (!res.ok) {
        return { error: json.error || `Message could not be sent (HTTP ${res.status})` };
      }
      if (!json.message) return { error: 'The server did not return the saved message.' };
      return { message: json.message };
    } catch (error) {
      return {
        error:
          error instanceof DOMException && error.name === 'AbortError'
            ? 'The send timed out. Retry this message safely.'
            : error instanceof Error
              ? `Message request failed: ${error.message}`
              : 'The message could not be sent. Please try again.',
      };
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  async function sendMessage(message: ChatMessageView) {
    const messageId = message.id;
    if (sendingIdsRef.current.has(messageId)) return;
    sendingIdsRef.current.add(messageId);
    setMessages((current) => current.map((item) => item.id === messageId
      ? { ...item, sendState: 'sending', sendError: undefined }
      : item));

    const result = await sendToServer(message.body, messageId);
    sendingIdsRef.current.delete(messageId);

    if (result.message) {
      const savedMessage = result.message;
      setMessages((current) =>
        mergeRoomMessage(current, [{ ...savedMessage, sendState: 'sent' }])
      );
      window.setTimeout(() => {
        setMessages((current) =>
          current.map((message) =>
            message.id === savedMessage.id
              ? { ...message, sendState: undefined }
              : message
          )
        );
      }, 1500);
    } else {
      setMessages((current) =>
        current.map((message) =>
          message.id === messageId
            ? {
                ...message,
                sendState: 'error',
                sendError: result.error ?? 'The message could not be sent.',
              }
            : message
        )
      );
    }
  }

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = body.trim();
    if (!trimmed) return;

    const optimistic: ChatMessageView = {
      id: crypto.randomUUID(),
      session_id: sessionId,
      sender_id: currentUserId,
      body: trimmed,
      created_at: new Date().toISOString(),
      sendState: 'sending',
    };
    setMessages((current) => mergeRoomMessage(current, [optimistic]));
    setBody('');
    await sendMessage(optimistic);
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-white">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-foreground">
          <MessagesSquare className="h-4 w-4 text-primary" /> Private chat
        </h2>
        <span
          className={cn(
            'flex items-center gap-1 text-xs font-medium',
            realtimeStatus === 'live'
              ? 'text-emerald-600'
              : realtimeStatus === 'failed'
                ? 'text-destructive'
                : 'text-muted-foreground'
          )}
        >
          <Lock className="h-3 w-3" />
          {realtimeStatus === 'live'
            ? 'Live'
            : realtimeStatus === 'failed'
              ? 'Failed'
              : 'Connecting'}
        </span>
      </div>

      <div ref={scrollRef} className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto p-4">
        {(loadError || realtimeError) && (
          <div className="space-y-1">
            {loadError && (
              <p role="alert" className="text-xs text-destructive">
                {loadError}
              </p>
            )}
            {realtimeError && (
              <p role="status" className="text-xs text-muted-foreground">
                Live updates failed: {realtimeError}. Syncing every 2 seconds.
              </p>
            )}
          </div>
        )}
        {messages.map((message) => {
          const isCurrentUser = message.sender_id === currentUserId;
          return (
            <div key={message.id} className="flex flex-col gap-1">
              <div className={cn('flex items-baseline gap-2', isCurrentUser && 'justify-end')}>
                <span className="text-xs font-semibold text-foreground">
                  {participantNames[message.sender_id] ||
                    (isCurrentUser ? currentUserName : otherUserName)}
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
                    <div className="flex items-center gap-2">
                      <span role="alert" className="font-medium text-destructive">
                        Not sent: {message.sendError}
                      </span>
                      <Button type="button" size="sm" variant="outline" onClick={() => void sendMessage(message)}>
                        Retry
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <form className="shrink-0 border-t border-border p-3" onSubmit={handleSend}>
        <div className="flex gap-2">
          <Input
            className="min-w-0"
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
