import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { BadgeDollarSign, CalendarClock, CalendarDays, UserCheck } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { MentorApplicationSection } from '@/components/mentor-application-section';
import { SessionCard } from '@/components/session-card';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/service-role';
import type { MentorshipSession } from '@/lib/types';
import { updateMentorBookingStatus } from './actions';

type Row = Record<string, unknown>;

function text(row: Row, key: string): string {
  return typeof row[key] === 'string' ? row[key] as string : '';
}

function asSession(row: Row, studentName: string): MentorshipSession {
  const startsAt = new Date(text(row, 'starts_at'));
  const rawStatus = text(row, 'status');
  const status: MentorshipSession['status'] = rawStatus === 'accepted'
    ? (startsAt.getTime() > Date.now() ? 'upcoming' : 'accepted')
    : rawStatus === 'completed'
      ? 'completed'
      : rawStatus === 'pending'
        ? 'requested'
        : 'cancelled';
  return {
    id: text(row, 'id'),
    mentorId: text(row, 'mentor_id'),
    studentId: text(row, 'student_id'),
    mentorName: studentName,
    studentName,
    topic: text(row, 'topic'),
    date: Number.isNaN(startsAt.getTime()) ? 'Date unavailable' : startsAt.toLocaleDateString(),
    time: Number.isNaN(startsAt.getTime()) ? '' : startsAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
    durationMinutes: typeof row.duration_min === 'number' ? row.duration_min : 0,
    status,
  };
}

function availabilityLabel(row: Row): string {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const day = typeof row.day_of_week === 'number' ? days[row.day_of_week] : null;
  return day && typeof row.slot_time === 'string' ? `${day} · ${row.slot_time}` : '';
}

export default async function MentorDashboardPage() {
  const { userId, sessionClaims } = await auth();
  if (!userId || sessionClaims?.metadata?.role !== 'mentor') redirect('/');

  let sessions: MentorshipSession[] = [];
  let availability: string[] = [];
  let pendingCount = 0;
  let upcomingCount = 0;
  let earnings = 0;
  let loadError: string | null = null;

  try {
    const supabase = createSupabaseServiceRoleClient();
    const [sessionsResult, availabilityResult, mentorResult] = await Promise.all([
      supabase.from('sessions')
        .select('id,mentor_id,student_id,starts_at,status,duration_min,topic,notes')
        .eq('mentor_id', userId)
        .order('starts_at', { ascending: true }),
      supabase.from('mentor_availability')
        .select('day_of_week,slot_time,is_active')
        .eq('mentor_id', userId)
        .eq('is_active', true)
        .order('day_of_week', { ascending: true })
        .order('slot_time', { ascending: true }),
      supabase.from('mentor_profiles')
        .select('hourly_rate')
        .eq('user_id', userId)
        .maybeSingle(),
    ]);
    if (sessionsResult.error) throw new Error(`Could not load sessions: ${sessionsResult.error.message}`);
    if (availabilityResult.error) throw new Error(`Could not load availability: ${availabilityResult.error.message}`);
    if (mentorResult.error) throw new Error(`Could not load mentor rate: ${mentorResult.error.message}`);

    const rows = (sessionsResult.data ?? []) as Row[];
    const ids = [...new Set(rows.map((row) => text(row, 'student_id')).filter(Boolean))];
    let profileById = new Map<string, string>();
    if (ids.length) {
      const { data, error } = await supabase.from('profiles').select('user_id,full_name').in('user_id', ids);
      if (error) throw new Error(`Could not load student names: ${error.message}`);
      profileById = new Map(((data ?? []) as Row[]).map((row) => [text(row, 'user_id'), text(row, 'full_name') || 'Student']));
    }

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const hourlyRate = typeof mentorResult.data?.hourly_rate === 'number' ? mentorResult.data.hourly_rate : 0;
    pendingCount = rows.filter((row) => row.status === 'pending').length;
    upcomingCount = rows.filter((row) => row.status === 'accepted' && Date.parse(text(row, 'starts_at')) > now.getTime()).length;
    earnings = rows.reduce((total, row) => {
      const timestamp = Date.parse(text(row, 'starts_at'));
      if (row.status !== 'completed' || timestamp < monthStart.getTime() || timestamp >= nextMonth.getTime()) return total;
      return total + hourlyRate * (typeof row.duration_min === 'number' ? row.duration_min : 0) / 60;
    }, 0);
    sessions = rows.map((row) => asSession(row, profileById.get(text(row, 'student_id')) || 'Student'));
    availability = ((availabilityResult.data ?? []) as Row[]).map(availabilityLabel).filter(Boolean);
  } catch (error) {
    loadError = error instanceof Error ? error.message : 'Unexpected error loading dashboard data.';
  }

  const pending = sessions.filter((session) => session.status === 'requested');
  const upcoming = sessions.filter((session) => session.status === 'upcoming');
  const past = sessions.filter((session) => session.status === 'completed' || session.status === 'accepted' || session.status === 'cancelled');

  return (
    <DashboardShell role="mentor" title="Mentor dashboard" subtitle="Manage your mentorship requests, sessions, availability, and profile." backHref="/" backLabel="Back to home" actions={<Button variant="outline" className="bg-white" asChild><a href="#mentor-application">Edit profile</a></Button>}>
      <div className="min-w-0 space-y-8">
        <MentorApplicationSection />
        {loadError && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">Dashboard data could not be loaded. {loadError}</p>}
        <div className="space-y-4 border-t border-border pt-8">
          <h2 className="font-display text-xl font-semibold text-foreground">Sessions &amp; availability</h2>
          <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard label="This month's earnings" value={loadError ? '—' : `$${earnings.toFixed(2)}`} icon={BadgeDollarSign} />
            <StatCard label="Upcoming sessions" value={loadError ? '—' : String(upcomingCount)} icon={CalendarDays} />
            <StatCard label="Pending requests" value={loadError ? '—' : String(pendingCount)} icon={UserCheck} />
          </div>
        </div>
        <Tabs defaultValue="requests">
          <TabsList><TabsTrigger value="requests">Booking requests</TabsTrigger><TabsTrigger value="sessions">Sessions</TabsTrigger><TabsTrigger value="availability">Availability</TabsTrigger></TabsList>
          <TabsContent value="requests" className="mt-5 space-y-3">
            {!loadError && pending.length === 0 ? <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No pending requests yet</p> : pending.map((session) => (
              <Card key={session.id}><CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"><div><div className="flex items-center gap-2"><span className="font-medium">{session.studentName}</span><Badge variant="secondary">Pending</Badge></div><p className="mt-2 text-sm">{session.topic}</p><p className="mt-2 text-xs text-muted-foreground">{session.date} at {session.time} · {session.durationMinutes} min</p></div><form action={updateMentorBookingStatus} className="flex shrink-0 gap-2"><input type="hidden" name="sessionId" value={session.id} /><Button size="sm" type="submit" name="status" value="accepted">Accept</Button><Button size="sm" type="submit" name="status" value="declined" variant="outline" className="bg-white">Decline</Button></form></CardContent></Card>
            ))}
          </TabsContent>
          <TabsContent value="sessions" className="mt-5 space-y-6">
            <div className="space-y-3"><h3 className="text-sm font-semibold">Upcoming</h3>{!loadError && upcoming.length === 0 ? <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No upcoming sessions</p> : upcoming.map((session) => <SessionCard key={session.id} session={session} />)}</div>
            <div className="space-y-3"><h3 className="text-sm font-semibold">Past</h3>{!loadError && past.length === 0 ? <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No past sessions</p> : past.map((session) => <SessionCard key={session.id} session={session} />)}</div>
          </TabsContent>
          <TabsContent value="availability" className="mt-5"><Card><CardHeader><CardTitle className="flex items-center gap-2 font-display text-lg"><CalendarClock className="h-5 w-5 text-primary" /> Weekly availability</CardTitle></CardHeader><CardContent><p className="mb-5 text-sm text-muted-foreground">Set your weekly slots in the mentor application. Approved availability is shown to students.</p>{loadError ? null : availability.length ? <ul className="mb-5 grid gap-2 sm:grid-cols-2">{availability.map((slot) => <li key={slot} className="rounded-lg border p-3 text-sm">{slot}</li>)}</ul> : <p className="mb-5 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No availability set yet</p>}<div className="flex justify-end"><Button variant="outline" className="bg-white" asChild><a href="#mentor-application">Edit application availability</a></Button></div></CardContent></Card></TabsContent>
        </Tabs>
      </div>
    </DashboardShell>
  );
}
