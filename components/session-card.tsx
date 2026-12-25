import Link from 'next/link';
import { Calendar, Clock, Video } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { MentorshipSession } from '@/lib/types';

interface SessionCardProps {
  session: MentorshipSession;
}

const statusStyles: Record<string, string> = {
  upcoming: 'bg-primary/10 text-primary',
  accepted: 'bg-muted text-muted-foreground',
  completed: 'bg-muted text-muted-foreground',
  requested: 'bg-warning/15 text-warning-foreground',
  cancelled: 'bg-destructive/10 text-destructive',
};

export function SessionCard({ session }: SessionCardProps) {
  return (
    <Card className="dashboard-session-card transition-shadow hover:shadow-md">
      <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className={statusStyles[session.status]}>
              {session.status.charAt(0).toUpperCase() + session.status.slice(1)}
            </Badge>
            <span className="truncate text-sm font-medium text-foreground">
              {session.mentorName}
            </span>
          </div>
          <p className="mt-1.5 truncate text-sm font-medium text-foreground">{session.topic}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" /> {session.date}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> {session.time} · {session.durationMinutes} min
            </span>
          </div>
        </div>
        {session.status === 'upcoming' ? (
          <Button size="sm" asChild className="shrink-0">
            <Link href={`/room/${session.id}`}>
              <Video className="mr-2 h-4 w-4" /> Join room
            </Link>
          </Button>
        ) : (
          <Button size="sm" variant="outline" className="shrink-0" disabled>
            {session.status === 'completed' ? 'Completed' : session.status === 'requested' ? 'Awaiting reply' : session.status === 'accepted' ? 'Session ended' : 'Cancelled'}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
