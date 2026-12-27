'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ConnectionState } from 'livekit-client';
import {
  LiveKitRoom,
  VideoConference,
  useConnectionState,
  useRoomContext,
} from '@livekit/components-react';
import { Camera, CameraOff, LoaderCircle, Mic, MicOff, Phone, PhoneOff, Shield } from 'lucide-react';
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
  onMentorStart: () => void;
}

interface LiveKitCredentials {
  token: string;
  serverUrl: string;
}

type CallState = 'idle' | 'connecting' | 'connected' | 'ended' | 'error';

function ConnectionStateMonitor({ onChange }: { onChange: (state: ConnectionState) => void }) {
  const state = useConnectionState();
  useEffect(() => onChange(state), [onChange, state]);
  return null;
}

function getConnectionLabel(state: ConnectionState): string {
  switch (state) {
    case ConnectionState.Connected: return 'Connected';
    case ConnectionState.Connecting: return 'Connecting';
    case ConnectionState.Reconnecting: return 'Reconnecting';
    case ConnectionState.SignalReconnecting: return 'Restoring signal';
    case ConnectionState.Disconnected: return 'Disconnected';
  }
}

function RoomCallControls({ onDisconnected }: { onDisconnected: () => void }) {
  const room = useRoomContext();
  const [micEnabled, setMicEnabled] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [micIssue, setMicIssue] = useState('');
  const [cameraIssue, setCameraIssue] = useState('');
  const baseClass = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50';

  async function toggleMicrophone() {
    const enabled = !micEnabled;
    try {
      await room.localParticipant.setMicrophoneEnabled(enabled);
      setMicEnabled(enabled);
      setMicIssue('');
    } catch (error) {
      setMicEnabled(false);
      setMicIssue(error instanceof Error ? error.message : 'Microphone unavailable.');
    }
  }

  async function toggleCamera() {
    const enabled = !cameraEnabled;
    try {
      await room.localParticipant.setCameraEnabled(enabled);
      setCameraEnabled(enabled);
      setCameraIssue('');
    } catch (error) {
      setCameraEnabled(false);
      setCameraIssue(error instanceof Error ? error.message : 'Camera unavailable.');
    }
  }

  async function disconnect() {
    try {
      await room.disconnect();
    } finally {
      onDisconnected();
    }
  }

  return (
    <div role="group" aria-label="Call controls" className="flex shrink-0 justify-center py-1">
      <div className="flex max-w-full items-center justify-center gap-2 rounded-full border border-slate-800 bg-slate-900 p-1.5">
        <button type="button" onClick={() => void toggleMicrophone()} aria-label={micEnabled ? 'Mute' : 'Turn on microphone'} title={micIssue || (micEnabled ? 'Mute' : 'Turn on microphone')} className={cn(baseClass, micEnabled ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-700 hover:bg-slate-600')}>
          {micEnabled ? <Mic aria-hidden="true" className="h-4 w-4" /> : <MicOff aria-hidden="true" className="h-4 w-4" />}
        </button>
        <button type="button" onClick={() => void toggleCamera()} aria-label={cameraEnabled ? 'Turn off camera' : 'Turn on camera'} title={cameraIssue || (cameraEnabled ? 'Turn off camera' : 'Turn on camera')} className={cn(baseClass, cameraEnabled ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-700 hover:bg-slate-600')}>
          {cameraEnabled ? <Camera aria-hidden="true" className="h-4 w-4" /> : <CameraOff aria-hidden="true" className="h-4 w-4" />}
        </button>
        <button type="button" onClick={() => void disconnect()} aria-label="End call" title="End call" className={cn(baseClass, 'bg-red-700 hover:bg-red-600')}>
          <PhoneOff aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function VideoPanel({ sessionId, mentorName, mentorAvatarUrl, sessionTopic, startTime, leaveHref, onMentorStart }: VideoPanelProps) {
  const isMentor = leaveHref === '/dashboard/mentor';
  const [credentials, setCredentials] = useState<LiveKitCredentials | null>(null);
  const [callState, setCallState] = useState<CallState>('idle');
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.Disconnected);
  const [errorMessage, setErrorMessage] = useState('');
  const [mentorStarted, setMentorStarted] = useState(isMentor);
  const isConnecting = useRef(false);

  useEffect(() => {
    if (isMentor) return;
    let active = true;
    const checkMentor = async () => {
      try {
        const response = await fetch('/api/livekit/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ sessionId, checkPresence: true }),
        });
        const result = await response.json();
        if (active && response.ok) setMentorStarted(Boolean(result.mentorConnected));
      } catch { /* Keep the join button disabled until presence is confirmed. */ }
    };
    void checkMentor();
    const timer = setInterval(() => void checkMentor(), 3000);
    return () => { active = false; clearInterval(timer); };
  }, [isMentor, sessionId]);

  const handleConnectionStateChange = useCallback((state: ConnectionState) => {
    setConnectionState(state);
    if (state === ConnectionState.Connected) {
      setCallState('connected');
      setErrorMessage('');
    }
  }, []);

  async function startCall() {
    if (isConnecting.current || (!isMentor && !mentorStarted)) return;
    if (isMentor) onMentorStart();
    isConnecting.current = true;
    setCallState('connecting');
    setErrorMessage('');
    try {
      const response = await fetch('/api/livekit/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ sessionId }),
      });
      const result: { token?: unknown; serverUrl?: unknown; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? `Could not authorize video (HTTP ${response.status})`);
      if (typeof result.token !== 'string' || typeof result.serverUrl !== 'string') throw new Error('The video service returned invalid access credentials.');
      setCredentials({ token: result.token, serverUrl: result.serverUrl });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not authorize video access.');
      setCallState('error');
    } finally {
      isConnecting.current = false;
    }
  }

  const mentorInitials = mentorName.split(/\s+/).filter(Boolean).map((part) => part[0]).join('');
  const connectionLabel = callState === 'error' ? 'Call error' : callState === 'connecting' ? 'Connecting' : callState === 'connected' ? getConnectionLabel(connectionState) : callState === 'ended' ? 'Call ended' : 'Ready';
  const callButtonDisabled = callState === 'connecting' || (!isMentor && !mentorStarted);

  return (
    <div data-lk-theme="default" className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-slate-950 p-3 sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Avatar className="h-9 w-9 border border-slate-700">
            {mentorAvatarUrl && <AvatarImage src={mentorAvatarUrl} alt={mentorName} />}
            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">{mentorInitials || 'M'}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold text-slate-100">{sessionTopic}</p>
            <p className="text-xs text-slate-500">Private mentorship room · {startTime}</p>
          </div>
        </div>
        <Badge variant="secondary" className={cn('shrink-0 gap-1 border', callState === 'error' ? 'border-red-700 bg-red-950 text-red-300' : callState === 'connected' ? 'border-emerald-700 bg-emerald-950 text-emerald-300' : 'border-slate-700 bg-slate-800 text-slate-300')}>
          <Shield className="h-3 w-3" /> {connectionLabel}
        </Badge>
      </div>

      {errorMessage && <p role="status" className="mt-2 text-center text-xs text-amber-300">{errorMessage}</p>}
      {(callState === 'connecting' || callState === 'connected') && credentials && (
        <LiveKitRoom
          serverUrl={credentials.serverUrl}
          token={credentials.token}
          connect
          options={{ adaptiveStream: true, dynacast: true }}
          className="mt-3 flex min-h-0 flex-1 flex-col overflow-hidden"
          onDisconnected={() => { setCredentials(null); setCallState('ended'); }}
          onError={(error) => { setErrorMessage(error.message); setCallState('error'); }}
        >
          <ConnectionStateMonitor onChange={handleConnectionStateChange} />
          <VideoConference className="min-h-0 min-w-0 flex-1 overflow-hidden [&_.lk-control-bar]:hidden" />
          <RoomCallControls onDisconnected={() => { setCredentials(null); setCallState('ended'); }} />
        </LiveKitRoom>
      )}

      {callState !== 'connected' && (
        <div className="mt-3 flex min-h-0 flex-1 flex-col items-center justify-center">
          <button
            type="button"
            onClick={() => void startCall()}
            disabled={callButtonDisabled}
            aria-label={isMentor ? 'Start call' : 'Join call'}
            title={isMentor ? 'Start call' : mentorStarted ? 'Join call' : 'Waiting for the mentor to start the call'}
            className={cn('flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40', callState === 'error' && 'ring-2 ring-red-500/60')}
          >
            {callState === 'connecting' ? <LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin" /> : <Phone aria-hidden="true" className="h-5 w-5" />}
          </button>
        </div>
      )}
    </div>
  );
}
