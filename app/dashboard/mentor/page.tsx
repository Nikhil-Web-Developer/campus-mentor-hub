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
import { SessionCard } from '@/components/session-card';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  bookingRequests,
  mentorAvailability,
  mentors,
  pastSessions,
  upcomingSessions,
} from '@/lib/data';

type RequestState = 'pending' | 'accepted' | 'declined';

export default function MentorDashboardPage() {
  const mentor = mentors[0]; // demo: Sarah Chen viewing her own dashboard
  const [requestStates, setRequestStates] = useState<Record<string, RequestState>>(
    Object.fromEntries(bookingRequests.map((r) => [r.id, 'pending' as RequestState]))
  );
  const [availability, setAvailability] = useState(mentorAvailability);
  const [profileOpen, setProfileOpen] = useState(false);
  const [rate, setRate] = useState(String(mentor.hourlyRate));
  const [headline, setHeadline] = useState(mentor.headline);

  const setRequest = (id: string, state: RequestState) =>
    setRequestStates((prev) => ({ ...prev, [id]: state }));

  const toggleSlot = (day: string, slot: string) =>
    setAvailability((prev) =>
      prev.map((d) =>
        d.day === day
          ? {
              ...d,
              slots: d.slots.includes(slot)
                ? d.slots.filter((s) => s !== slot)
                : [...d.slots, slot].sort(),
            }
          : d
      )
    );

  return (
    <DashboardShell
      role="mentor"
      title="Mentor dashboard"
      subtitle="Manage your mentorship requests, sessions, availability, and profile."
      backHref="/"
      backLabel="Back to home"
      actions={
        <Button variant="outline" className="bg-white" onClick={() => setProfileOpen((v) => !v)}>
          {profileOpen ? 'Close profile editor' : 'Edit profile'}
        </Button>
      }
    >
      <div className="min-w-0 space-y-8">
        <MentorApplicationSection />

        <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="This month's earnings" value="$1,240" delta="+18% vs Nov" icon={BadgeDollarSign} />
          <StatCard label="Upcoming sessions" value="4" icon={CalendarDays} />
          <StatCard label="Pending requests" value={String(bookingRequests.filter((r) => requestStates[r.id] === 'pending').length)} icon={UserCheck} />
        </div>

        {/* Profile management (collapsible) */}
        {profileOpen && (
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-lg">Profile management</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="rate">Hourly rate (USD)</Label>
                  <Input id="rate" type="number" min={15} value={rate} onChange={(e) => setRate(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tz">Time zone</Label>
                  <Input id="tz" value={mentor.timezone ?? ''} readOnly className="bg-muted" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="headline">Headline</Label>
                <Input id="headline" value={headline ?? ''} onChange={(e) => setHeadline(e.target.value)} />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Accept new students</p>
                  <p className="text-xs text-muted-foreground">
                    Turn off to hide your profile from search while keeping existing sessions.
                  </p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" className="bg-white" onClick={() => setProfileOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={() => setProfileOpen(false)}>
                  <Check className="mr-2 h-4 w-4" /> Save changes
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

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
                  Click a time to toggle it. Students only see slots you leave enabled.
                </p>
                <div className="space-y-3">
                  {availability.map((d) => (
                    <div
                      key={d.day}
                      className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-center"
                    >
                      <span className="w-24 text-sm font-medium text-foreground">{d.day}</span>
                      <div className="flex flex-wrap gap-2">
                        {['9:00 AM', '10:00 AM', '2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM', '6:00 PM', '7:00 PM'].map(
                          (slot) => {
                            const active = d.slots.includes(slot);
                            return (
                              <button
                                key={slot}
                                onClick={() => toggleSlot(d.day, slot)}
                                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                                  active
                                    ? 'border-primary bg-primary text-primary-foreground'
                                    : 'border-input bg-white text-muted-foreground hover:border-primary/50'
                                }`}
                              >
                                {slot}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex justify-end">
                  <Button>Save availability</Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardShell>
  );
}
