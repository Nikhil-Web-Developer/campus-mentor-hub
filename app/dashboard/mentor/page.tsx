'use client';

import { useState } from 'react';
import {
  BadgeDollarSign,
  CalendarClock,
  CalendarDays,
  Check,
  MessageSquare,
  UserCheck,
  X,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { MentorApplicationSection } from '@/components/mentor-application-section';
import { SampleDataNotice } from '@/components/sample-data-notice';
import { SessionCard } from '@/components/session-card';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  bookingRequests,
  pastSessions,
  upcomingSessions,
} from '@/lib/data';

type RequestState = 'pending' | 'accepted' | 'declined';

export default function MentorDashboardPage() {
  const [requestStates, setRequestStates] = useState<Record<string, RequestState>>(
    Object.fromEntries(bookingRequests.map((r) => [r.id, 'pending' as RequestState]))
  );

  const setRequest = (id: string, state: RequestState) =>
    setRequestStates((prev) => ({ ...prev, [id]: state }));

  return (
    <DashboardShell
      role="mentor"
      title="Mentor dashboard"
      subtitle="Manage your mentorship requests, sessions, availability, and profile."
      backHref="/"
      backLabel="Back to home"
      actions={
        <Button variant="outline" className="bg-white" asChild>
          <a href="#mentor-application">Edit profile</a>
        </Button>
      }
    >
      <div className="min-w-0 space-y-8">
        <MentorApplicationSection />

        <div className="space-y-4 border-t border-border pt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-foreground">
                Sessions &amp; availability
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Booking requests, earnings, and weekly slots will appear here once live booking is connected.
              </p>
            </div>
            <SampleDataNotice />
          </div>

          <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard label="This month's earnings" value="$1,240" delta="+18% vs Nov" icon={BadgeDollarSign} />
            <StatCard label="Upcoming sessions" value="4" icon={CalendarDays} />
            <StatCard label="Pending requests" value={String(bookingRequests.filter((r) => requestStates[r.id] === 'pending').length)} icon={UserCheck} />
          </div>
        </div>

        <Tabs defaultValue="requests">
          <TabsList>
            <TabsTrigger value="requests">Booking requests</TabsTrigger>
            <TabsTrigger value="sessions">Sessions</TabsTrigger>
            <TabsTrigger value="availability">Availability</TabsTrigger>
          </TabsList>

          {/* Booking requests */}
          <TabsContent value="requests" className="mt-5 space-y-3">
            {bookingRequests.map((r) => (
              <Card key={r.id}>
                <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-foreground">{r.studentName}</span>
                      <Badge variant="secondary">
                        {requestStates[r.id] === 'pending'
                          ? 'Pending'
                          : requestStates[r.id] === 'accepted'
                            ? 'Accepted'
                            : 'Declined'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm font-medium text-foreground">{r.topic}</p>
                    <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
                      “{r.message}”
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Requested: {r.requestedDate} at {r.requestedTime} · {r.durationMinutes} min ·
                      {' '}{r.studentEmail}
                    </p>
                  </div>
                  {requestStates[r.id] === 'pending' ? (
                    <div className="flex shrink-0 gap-2">
                      <Button size="sm" onClick={() => setRequest(r.id, 'accepted')}>
                        <Check className="mr-1.5 h-4 w-4" /> Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="bg-white"
                        onClick={() => setRequest(r.id, 'declined')}
                      >
                        <X className="mr-1.5 h-4 w-4" /> Decline
                      </Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="outline" className="shrink-0 bg-white" asChild>
                      <a href={`mailto:${r.studentEmail}`}>
                        <MessageSquare className="mr-1.5 h-4 w-4" /> Message student
                      </a>
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          {/* Sessions */}
          <TabsContent value="sessions" className="mt-5 space-y-6">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Upcoming</h3>
              {upcomingSessions.map((s) => (
                <SessionCard key={s.id} session={{ ...s, mentorName: s.studentName }} />
              ))}
            </div>
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Past</h3>
              {pastSessions.map((s) => (
                <SessionCard key={s.id} session={{ ...s, mentorName: s.studentName }} />
              ))}
            </div>
          </TabsContent>

          {/* Availability */}
          <TabsContent value="availability" className="mt-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-display text-lg">
                  <CalendarClock className="h-5 w-5 text-primary" /> Weekly availability
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="mb-5 text-sm text-muted-foreground">
                  Set your weekly slots in the mentor application. Approved availability is shown to students.
                </p>
                <div className="flex justify-end">
                  <Button variant="outline" className="bg-white" asChild>
                    <a href="#mentor-application">Edit application availability</a>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardShell>
  );
}
