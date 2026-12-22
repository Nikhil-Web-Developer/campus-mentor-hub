'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ConnectionState, Track } from 'livekit-client';
import {
  ControlBar,
  GridLayout,
  LiveKitRoom,
  ParticipantTile,
  RoomAudioRenderer,
  useConnectionState,
  useTracks,
} from '@livekit/components-react';
import { PhoneOff, Shield } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface VideoPanelProps {
  sessionId: string;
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

function LiveKitConference({
  onConnectionStateChange,
  onDeviceError,
}: {
  onConnectionStateChange: (state: ConnectionState) => void;
  onDeviceError: (message: string) => void;
}) {
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  );

  return (
    <>
      <RoomAudioRenderer />
      <ConnectionStateMonitor onChange={onConnectionStateChange} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 pt-3">
        <GridLayout
          tracks={tracks}
          className="min-h-0 flex-1 overflow-hidden rounded-xl border border-slate-700 bg-slate-900"
        >
          <ParticipantTile />
        </GridLayout>
        <ControlBar
          controls={{
            microphone: true,
            camera: true,
            screenShare: true,
            chat: false,
            leave: false,
            settings: true,
          }}
          onDeviceError={({ error }) => onDeviceError(error.message)}
        />
      </div>
    </>
  );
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

export function VideoPanel({
  sessionId,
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

  useEffect(() => {
    let active = true;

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

  const connectionLabel = isLoadingToken
    ? 'Checking access'
    : tokenError
      ? 'Unavailable'
      : getConnectionLabel(connectionState);
  const isConnected = connectionState === ConnectionState.Connected && !tokenError;

  return (
    <div
      data-lk-theme="default"
      className="flex h-full min-h-0 flex-col bg-slate-950 p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold text-slate-100">
            {sessionTopic}
          </p>
          <p className="text-xs text-slate-500">Private mentorship room · {startTime}</p>
        </div>
        <Badge
          variant="secondary"
          className={cn(
            'shrink-0 gap-1 border',
            isConnected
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
          Verifying booking access…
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
          onError={(error) => setConnectionError(error.message)}
        >
          <LiveKitConference
            onConnectionStateChange={setConnectionState}
            onDeviceError={setConnectionError}
          />
        </LiveKitRoom>
      )}

      <div className="mt-3 flex justify-center">
        <Button
          className="rounded-full bg-red-600 text-white hover:bg-red-500"
          size="sm"
          asChild
        >
          <Link href={leaveHref}>
            <PhoneOff className="mr-2 h-4 w-4" /> Leave room
          </Link>
        </Button>
      </div>
    </div>
  );
}
