'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ConnectionState, Track } from 'livekit-client';
import {
  MediaDeviceMenu,
  TrackToggle,
  LiveKitRoom,
  VideoConference,
  useConnectionState,
  useRoomContext,
} from '@livekit/components-react';
import { Camera, Mic, MonitorUp, PhoneOff, Shield, Volume2 } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface VideoPanelProps {
  sessionId: string;
  mentorName: string;
  mentorAvatarUrl: string;
  sessionTopic: string;
  startTime: string;
  leaveHref: string;
}

interface LiveKitCredentials {
  token: string;
  serverUrl: string;
}

function ConnectionStateMonitor({
  onChange,
}: {
  onChange: (state: ConnectionState) => void;
}) {
  const state = useConnectionState();

  useEffect(() => onChange(state), [onChange, state]);
  return null;
}

function getConnectionLabel(state: ConnectionState): string {
  switch (state) {
    case ConnectionState.Connected:
      return 'Connected';
    case ConnectionState.Connecting:
      return 'Connecting';
    case ConnectionState.Reconnecting:
      return 'Reconnecting';
    case ConnectionState.SignalReconnecting:
      return 'Restoring signal';
    case ConnectionState.Disconnected:
      return 'Disconnected';
  }
}

function RoomCallControls({ leaveHref }: { leaveHref: string }) {
  const connectionState = useConnectionState();
  const room = useRoomContext();
  const router = useRouter();
  const isLeaving = useRef(false);
  const isJoined = connectionState === ConnectionState.Connected;
  const controlClassName =
    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-white transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50';

  async function leaveRoom() {
    if (isLeaving.current) return;
    isLeaving.current = true;

    if (connectionState === ConnectionState.Connected) {
      try {
        await room.disconnect();
      } catch (error) {
        console.warn(
          'Could not cleanly disconnect from the video room:',
          error instanceof Error ? error.message : 'Unknown disconnect error.'
        );
      }
    }

    router.push(leaveHref);
  }

  return (
    <div role="group" aria-label="Call controls" className="flex shrink-0 justify-center py-1">
      <div className="flex max-w-full items-center justify-center gap-2 rounded-full border border-slate-800 bg-slate-900 p-1.5">
        <TrackToggle
          source={Track.Source.Microphone}
          showIcon={false}
          disabled={!isJoined}
          aria-label="Toggle microphone"
          title="Toggle microphone"
          className={controlClassName}
        >
          <Mic aria-hidden="true" className="h-4 w-4" />
        </TrackToggle>
        <TrackToggle
          source={Track.Source.Camera}
          showIcon={false}
          disabled={!isJoined}
          aria-label="Toggle camera"
          title="Toggle camera"
          className={controlClassName}
        >
          <Camera aria-hidden="true" className="h-4 w-4" />
        </TrackToggle>
        <MediaDeviceMenu
          kind="audiooutput"
          aria-label="Select speaker or audio output"
          title="Speaker / audio output"
          className={controlClassName}
          disabled={!isJoined}
        >
          <Volume2 aria-hidden="true" className="h-4 w-4" />
        </MediaDeviceMenu>
        <TrackToggle
          source={Track.Source.ScreenShare}
          showIcon={false}
          disabled={!isJoined}
          aria-label="Toggle screen sharing"
          title="Toggle screen sharing"
          className={controlClassName}
        >
          <MonitorUp aria-hidden="true" className="h-4 w-4" />
        </TrackToggle>
        <button
          type="button"
          onClick={() => void leaveRoom()}
          aria-label="Leave room"
          title="Leave room"
          className={cn(controlClassName, 'bg-red-700 hover:bg-red-600')}
        >
          <PhoneOff aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function LeaveRoomLink({ href }: { href: string }) {
  return (
    <div className="mt-3 flex shrink-0 justify-center">
      <Link
        href={href}
        aria-label="Leave room"
        title="Leave room"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-red-700 text-white transition-colors hover:bg-red-600"
      >
        <PhoneOff aria-hidden="true" className="h-4 w-4" />
      </Link>
    </div>
  );
}

export function VideoPanel({
  sessionId,
  mentorName,
  mentorAvatarUrl,
  sessionTopic,
  startTime,
  leaveHref,
}: VideoPanelProps) {
  const [credentials, setCredentials] = useState<LiveKitCredentials | null>(null);
  const [isLoadingToken, setIsLoadingToken] = useState(true);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    ConnectionState.Disconnected
  );
  const handleConnectionStateChange = useCallback((state: ConnectionState) => {
    setConnectionState(state);
    if (state === ConnectionState.Connected) setConnectionError(null);
  }, []);

  useEffect(() => {
    let active = true;
    setCredentials(null);
    setTokenError(null);
    setConnectionError(null);
    setConnectionState(ConnectionState.Disconnected);
    setIsLoadingToken(true);

    async function requestToken() {
      try {
        const response = await fetch('/api/livekit/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ sessionId }),
        });
        const result: {
          token?: unknown;
          serverUrl?: unknown;
          error?: string;
        } = await response.json();

        if (!response.ok) {
          throw new Error(result.error ?? `Could not authorize video (HTTP ${response.status})`);
        }
        if (typeof result.token !== 'string' || typeof result.serverUrl !== 'string') {
          throw new Error('The video service returned an invalid access token.');
        }
        if (!active) return;

        setCredentials({ token: result.token, serverUrl: result.serverUrl });
        setTokenError(null);
      } catch (error) {
        if (active) {
          setTokenError(
            error instanceof Error ? error.message : 'Could not authorize video access.'
          );
        }
      } finally {
        if (active) setIsLoadingToken(false);
      }
    }

    void requestToken();
    return () => {
      active = false;
    };
  }, [sessionId]);

  const errorReason = tokenError ?? connectionError;
  const connectionLabel = isLoadingToken
    ? 'Connecting'
    : errorReason
      ? `Error: ${errorReason}`
      : getConnectionLabel(connectionState);
  const isConnected =
    connectionState === ConnectionState.Connected && !tokenError && !connectionError;
  const mentorInitials = mentorName
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('');

  return (
    <div
      data-lk-theme="default"
      className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-slate-950 p-3 sm:p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Avatar className="h-9 w-9 border border-slate-700">
            {mentorAvatarUrl && <AvatarImage src={mentorAvatarUrl} alt={mentorName} />}
            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
              {mentorInitials || 'M'}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold text-slate-100">
              {sessionTopic}
            </p>
            <p className="text-xs text-slate-500">Private mentorship room · {startTime}</p>
          </div>
        </div>
        <Badge
          variant="secondary"
          className={cn(
            'shrink-0 gap-1 border',
            errorReason
              ? 'border-red-700 bg-red-950 text-red-300'
              : isConnected
              ? 'border-emerald-700 bg-emerald-950 text-emerald-300'
              : 'border-slate-700 bg-slate-800 text-slate-300'
          )}
        >
          <Shield className="h-3 w-3" /> {connectionLabel}
        </Badge>
      </div>

      {tokenError && (
        <p role="alert" className="mt-3 text-center text-xs text-amber-300">
          {tokenError}
        </p>
      )}
      {connectionError && (
        <p role="alert" className="mt-3 text-center text-xs text-amber-300">
          {connectionError}
        </p>
      )}

      {isLoadingToken && (
        <div role="status" className="flex min-h-0 flex-1 items-center justify-center text-sm text-slate-400">
          Connecting to video…
        </div>
      )}
      {!isLoadingToken && credentials && !tokenError && (
        <LiveKitRoom
          serverUrl={credentials.serverUrl}
          token={credentials.token}
          connect
          audio
          video
          options={{ adaptiveStream: true, dynacast: true }}
          className="mt-3 flex min-h-0 flex-1 flex-col overflow-hidden"
          onError={(error) => {
            console.error('LiveKit room connection failed:', error.message);
            setConnectionError(error.message);
          }}
        >
          <ConnectionStateMonitor onChange={handleConnectionStateChange} />
          <VideoConference
            className="min-h-0 min-w-0 flex-1 overflow-hidden [&_.lk-control-bar]:hidden"
          />
          <RoomCallControls leaveHref={leaveHref} />
        </LiveKitRoom>
      )}
      {(!credentials || tokenError) && <LeaveRoomLink href={leaveHref} />}
    </div>
  );
}
