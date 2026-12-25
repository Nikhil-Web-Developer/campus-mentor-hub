'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpen, CalendarDays, Clock, Search, Users } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { SessionCard } from '@/components/session-card';
import { MentorCard } from '@/components/mentor-card';
import { StatCard } from '@/components/stat-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import type { Mentor, MentorshipSession } from '@/lib/types';

interface StudentDashboardContentProps {
  mentors: Mentor[];
  mentorError: string | null;
  sessions: MentorshipSession[];
  sessionError: string | null;
}

export function StudentDashboardContent({ mentors, mentorError, sessions, sessionError }: StudentDashboardContentProps) {
  const [query, setQuery] = useState('');
  const [skill, setSkill] = useState('All');

  const allSkills = useMemo(
    () => ['All', ...Array.from(new Set(mentors.flatMap((m) => m.skills))).sort()],
    [mentors]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mentors.filter((m) => {
      const matchesQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        (m.company ?? '').toLowerCase().includes(q) ||
        m.skills.some((s) => s.toLowerCase().includes(q));
      const matchesSkill = skill === 'All' || m.skills.includes(skill);
      return matchesQuery && matchesSkill;
    });
  }, [mentors, query, skill]);
  const upcomingSessions = sessions.filter((session) => session.status === 'upcoming');
  const pendingSessions = sessions.filter((session) => session.status === 'requested');
  const completedSessions = sessions.filter((session) => session.status === 'completed');
  const pastSessions = sessions.filter((session) => session.status === 'completed' || session.status === 'accepted');
  const mentorsWorkedWith = new Set(completedSessions.map((session) => session.mentorId)).size;

  return (
    <DashboardShell
      role="student"
      title="Student dashboard"
      subtitle="Your next steps, upcoming sessions, and mentor matches in one place."
      backHref="/"
      backLabel="Back to home"
      actions={
        <Button asChild>
          <Link href="#find">Find a mentor</Link>
        </Button>
      }
    >
      <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* Main column */}
        <div className="min-w-0 space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard label="Upcoming sessions" value={sessionError ? '—' : String(upcomingSessions.length)} icon={CalendarDays} />
            <StatCard label="Sessions completed" value={sessionError ? '—' : String(completedSessions.length)} icon={BookOpen} />
            <StatCard label="Mentors worked with" value={sessionError ? '—' : String(mentorsWorkedWith)} icon={Users} />
          </div>

          {sessionError && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">Sessions could not be loaded. {sessionError}</p>}

          <section id="upcoming" className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-foreground">Upcoming sessions</h2>
            <div className="space-y-3">
              {!sessionError && upcomingSessions.length === 0 ? <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No upcoming sessions</p> : upcomingSessions.map((s) => (
                <SessionCard key={s.id} session={s} />
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-foreground">Booking requests</h2>
            <div className="space-y-3">
              {!sessionError && pendingSessions.length === 0 ? <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No pending booking requests</p> : pendingSessions.map((s) => <SessionCard key={s.id} session={s} />)}
            </div>
          </section>

          <section id="find" className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-foreground">Find a mentor</h2>
            <Card>
              <CardContent className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search by name, company, or skill…"
                      className="pl-9"
                    />
                  </div>
                  <Button
                    variant="outline"
                    className="bg-white"
                    onClick={() => {
                      setQuery('');
                      setSkill('All');
                    }}
                  >
                    Reset
                  </Button>
                </div>
                <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
                  {allSkills.map((s) => (
                    <button
                      key={s}
                      onClick={() => setSkill(s)}
                      className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                        skill === s
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input bg-white text-muted-foreground hover:border-primary/50'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Tabs defaultValue="all">
              <TabsList>
                <TabsTrigger value="all">All mentors</TabsTrigger>
                <TabsTrigger value="saved">Saved</TabsTrigger>
              </TabsList>
              <TabsContent value="all" className="mt-4">
                  {mentorError ? (
                    <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center text-sm text-destructive">
                      Mentors could not be loaded. {mentorError}
                    </p>
                  ) : mentors.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                      No mentors yet
                    </p>
                  ) : filtered.length > 0 ? (
                  <div className="grid gap-5 sm:grid-cols-2">
                    {filtered.map((m) => (
                      <MentorCard key={m.id} mentor={m} />
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                    No mentors match your search. Try a different keyword or skill.
                  </p>
                )}
              </TabsContent>
              <TabsContent value="saved" className="mt-4">
                <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No saved mentors yet</p>
              </TabsContent>
            </Tabs>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-foreground">Recent sessions</h2>
            <div className="space-y-3">
              {!sessionError && pastSessions.length === 0 ? <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No completed sessions yet</p> : pastSessions.map((s) => (
                <SessionCard key={s.id} session={s} />
              ))}
            </div>
          </section>
        </div>

        {/* Sidebar */}
        <aside className="min-w-0 space-y-5">
          {upcomingSessions[0] ? <Card>
            <CardContent className="p-5">
              <h3 className="flex items-center gap-2 font-display text-base font-semibold text-foreground">
                <Clock className="h-4 w-4 text-primary" /> Next session
              </h3>
              <p className="mt-3 text-sm font-medium text-foreground">
                {upcomingSessions[0].topic}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                with {upcomingSessions[0].mentorName}
              </p>
              <div className="mt-3 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
                <div>{upcomingSessions[0].date}</div>
                <div className="mt-0.5">
                  {upcomingSessions[0].time} · {upcomingSessions[0].durationMinutes} min
                </div>
              </div>
              <Button className="mt-4 w-full" asChild>
                <Link href={`/room/${upcomingSessions[0].id}`}>Enter mentorship room</Link>
              </Button>
            </CardContent>
          </Card> : <Card><CardContent className="p-5"><h3 className="flex items-center gap-2 font-display text-base font-semibold text-foreground"><Clock className="h-4 w-4 text-primary" /> Next session</h3><p className="mt-3 text-sm text-muted-foreground">{sessionError ? 'Session details are unavailable.' : 'No upcoming sessions'}</p></CardContent></Card>}
        </aside>
      </div>
    </DashboardShell>
  );
}
