'use client';

import { useState } from 'react';
import { Mic, MicOff, Video, VideoOff, MonitorUp, PhoneOff, Shield } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface VideoPanelProps {
  mentorName: string;
  mentorAvatar: string;
  studentName: string;
  sessionTopic: string;
}

function ParticipantTile({
  name,
  avatarUrl,
  isSelf,
  camOn,
  micOn,
}: {
  name: string;
  avatarUrl?: string;
  isSelf?: boolean;
  camOn: boolean;
  micOn: boolean;
}) {
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('');
  return (
    <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-700 bg-slate-900 py-8">
      {camOn ? (
        <>
          <Avatar className="h-20 w-20 border-2 border-slate-600">
            {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
            <AvatarFallback className="bg-slate-800 font-display text-xl text-slate-200">
              {initials}
            </AvatarFallback>
          </Avatar>
          <p className="mt-1 text-xs text-slate-500">Live video connects when the session starts</p>
        </>
      ) : (
        <>
          <Avatar className="h-20 w-20 border-2 border-slate-600">
            {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
            <AvatarFallback className="bg-slate-800 font-display text-xl text-slate-200">
              {initials}
            </AvatarFallback>
          </Avatar>
          <p className="mt-2 text-xs text-slate-400">Camera is off</p>
        </>
      )}
      <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-md bg-slate-800/90 px-2 py-1 text-xs font-medium text-slate-200">
        {micOn ? <Mic className="h-3 w-3" /> : <MicOff className="h-3 w-3 text-red-400" />}
        {name}
        {isSelf && <span className="text-slate-500">(you)</span>}
      </div>
    </div>
  );
}

export function VideoPanel({ mentorName, mentorAvatar, studentName, sessionTopic }: VideoPanelProps) {
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);

  return (
    <div className="flex h-full flex-col bg-slate-950 p-4">
      <div className="flex items-center justify-between">
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold text-slate-100">
            {sessionTopic}
          </p>
          <p className="text-xs text-slate-500">Private mentorship room</p>
        </div>
        <Badge variant="secondary" className="shrink-0 gap-1 border border-amber-500/30 bg-amber-500/10 text-amber-300">
          <Shield className="h-3 w-3" /> Sample data
        </Badge>
      </div>

      <div className="mt-4 flex min-h-0 flex-1 flex-col gap-3">
        <ParticipantTile name={mentorName} avatarUrl={mentorAvatar} camOn={camOn} micOn />
        <ParticipantTile name={studentName} isSelf camOn={camOn} micOn={micOn} />
      </div>

      {/* Session controls */}
      <div className="mt-4 flex items-center justify-center gap-2">
        <Button
          size="icon"
          variant="outline"
          className={cn(
            'rounded-full border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-slate-100',
            !micOn && 'border-red-500/50 text-red-400'
          )}
          onClick={() => setMicOn((v) => !v)}
          aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
        >
          {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
        </Button>
        <Button
          size="icon"
          variant="outline"
          className={cn(
            'rounded-full border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-slate-100',
            !camOn && 'border-red-500/50 text-red-400'
          )}
          onClick={() => setCamOn((v) => !v)}
          aria-label={camOn ? 'Turn camera off' : 'Turn camera on'}
        >
          {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
        </Button>
        <Button
          size="icon"
          variant="outline"
          className="rounded-full border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-slate-100"
          aria-label="Share screen (available once LiveKit is connected)"
          disabled
        >
          <MonitorUp className="h-4 w-4" />
        </Button>
        <Button className="ml-2 rounded-full bg-red-600 text-white hover:bg-red-500" size="sm">
          <PhoneOff className="mr-2 h-4 w-4" /> Leave
        </Button>
      </div>
    </div>
  );
}
