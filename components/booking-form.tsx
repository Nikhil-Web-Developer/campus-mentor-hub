'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { CalendarCheck, Check, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import type { Mentor } from '@/lib/types';
import { cn } from '@/lib/utils';
import { createBooking } from '@/app/book/actions';

const TIMES = ['9:00 AM', '10:30 AM', '1:00 PM', '3:00 PM', '4:30 PM', '6:00 PM'];

const DURATIONS = [
  { minutes: 30, label: '30 min' },
  { minutes: 60, label: '60 min' },
];

const TOPICS = [
  'Interview preparation',
  'Resume / CV review',
  'Career planning',
  'Code review',
  'Portfolio review',
  'Other',
];

interface Slot { dateKey: string; label: string }

function getScheduledAt(
  dateKey: string,
  timeLabel: string,
  timezone?: string | null
): string | null {
  const time = timeLabel.match(/^(\d{1,2}):(\d{2}) (AM|PM)$/);
  const [year, month, day] = dateKey.split('-').map(Number);
  if (!time || !year || !month || !day) return null;

  let hour = Number(time[1]) % 12;
  if (time[3] === 'PM') hour += 12;
  const minute = Number(time[2]);
  const offset = timezone?.match(/\(UTC([+-])(\d{1,2})(?::(\d{2}))?\)/);
  let timestamp: number;

  if (offset) {
    const offsetMinutes =
      (Number(offset[2]) * 60 + Number(offset[3] ?? 0)) * (offset[1] === '+' ? 1 : -1);
    timestamp = Date.UTC(year, month - 1, day, hour, minute) - offsetMinutes * 60_000;
  } else {
    timestamp = new Date(year, month - 1, day, hour, minute).getTime();
  }

  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}

export function BookingForm({ mentor }: { mentor: Mentor }) {
  const days: Slot[] = useMemo(() => {
    const out: Slot[] = [];
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    for (let i = 1; out.length < 14; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() + i);
      if (d.getDay() !== 0) {
        out.push({
          dateKey: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
          label: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        });
      }
    }
    return out;
  }, []);

  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState<string>(days[0].dateKey);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [duration, setDuration] = useState(60);
  const [topic, setTopic] = useState(TOPICS[0]);
  const [notes, setNotes] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const visibleDays = days.slice(weekOffset * 7, weekOffset * 7 + 7);
  const selectedDayLabel = days.find((day) => day.dateKey === selectedDay)?.label ?? '';
  const price = mentor.hourlyRate != null
    ? Math.round((mentor.hourlyRate * duration) / 60)
    : null;

  const canConfirm = Boolean(selectedTime);

  async function handleConfirm() {
    if (!selectedTime) return;
    const scheduledAt = getScheduledAt(selectedDay, selectedTime, mentor.timezone);
    if (!scheduledAt) {
      setSubmitError('Select a valid date and time.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const result = await createBooking({
        mentorId: mentor.id,
        scheduledAt,
        durationMinutes: duration,
        topic,
        notes,
      });
      if (!result.ok) {
        setSubmitError(result.error);
        return;
      }
      setConfirmed(true);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'The booking could not be saved. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (confirmed) {
    return (
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          <Card className="w-full min-w-0 max-w-md text-center">
            <CardContent className="p-8">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/10 text-success">
                <Check className="h-8 w-8" />
              </span>
              <h1 className="mt-5 font-display text-2xl font-semibold text-foreground">
                Session requested
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Your {duration}-minute session with {mentor.name} on {selectedDayLabel} at{' '}
                {selectedTime} was sent. You will get an email once it is confirmed.
              </p>
              <div className="mt-6 flex flex-col gap-2">
                <Button asChild>
                  <Link href="/dashboard/student">View my sessions</Link>
                </Button>
                <Button variant="outline" className="bg-white" asChild>
                  <Link href={`/mentors/${mentor.id}`}>Back to profile</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        <div className="mx-auto w-full max-w-6xl min-w-0 px-4 py-8 sm:px-6">
          <Link
            href={`/mentors/${mentor.id}`}
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            ← Back to {mentor.name}&apos;s profile
          </Link>
          <h1 className="mt-4 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Book a session
          </h1>

          <div className="mt-8 grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            {/* Left: calendar + details */}
            <div className="min-w-0 space-y-6">
              <Card>
                <CardHeader className="flex-row items-center justify-between space-y-0">
                  <CardTitle className="flex items-center gap-2 font-display text-lg">
                    <CalendarCheck className="h-5 w-5 text-primary" /> Pick a date
                  </CardTitle>
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={weekOffset === 0}
                      onClick={() => setWeekOffset((w) => Math.max(0, w - 1))}
                      aria-label="Previous week"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={weekOffset >= 1}
                      onClick={() => setWeekOffset((w) => Math.min(1, w + 1))}
                      aria-label="Next week"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
                    {visibleDays.map((d) => (
                      <button
                        key={d.label}
                        onClick={() => {
                          setSelectedDay(d.dateKey);
                          setSelectedTime(null);
                        }}
                        className={cn(
                          'rounded-lg border px-2 py-3 text-center text-xs font-medium transition-colors',
                          selectedDay === d.dateKey
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-input bg-white text-foreground hover:border-primary/50'
                        )}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>

                  <div className="mt-6">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Clock className="h-4 w-4 text-primary" /> Available times
                      {mentor.timezone && (
                        <span className="font-normal text-muted-foreground">({mentor.timezone})</span>
                      )}
                    </h3>
                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {TIMES.map((t) => (
                        <button
                          key={t}
                          onClick={() => setSelectedTime(t)}
                          className={cn(
                            'rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors',
                            selectedTime === t
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-input bg-white text-foreground hover:border-primary/50'
                          )}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="font-display text-lg">Session details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="space-y-2">
                    <Label>Duration</Label>
                    <div className="flex gap-2">
                      {DURATIONS.map((d) => (
                        <button
                          key={d.minutes}
                          onClick={() => setDuration(d.minutes)}
                          className={cn(
                            'rounded-lg border px-4 py-2 text-sm font-medium transition-colors',
                            duration === d.minutes
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-input bg-white text-foreground hover:border-primary/50'
                          )}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="topic">What would you like to focus on?</Label>
                    <select
                      id="topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="flex h-10 w-full rounded-md border border-input bg-white px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      {TOPICS.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="notes">Notes for {mentor.name.split(' ')[0]} (optional)</Label>
                    <Textarea
                      id="notes"
                      rows={4}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Share context, links, or specific questions so the session starts ready."
                    />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right: summary */}
            <aside className="min-w-0 space-y-5 lg:sticky lg:top-24 lg:self-start">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-12 w-12">
                      {mentor.avatarUrl && <AvatarImage src={mentor.avatarUrl} alt={mentor.name} />}
                      <AvatarFallback className="bg-primary/10 text-primary">
                        {mentor.name.split(' ').map((n) => n[0]).join('')}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="font-display font-semibold text-foreground">{mentor.name}</p>
                      {(mentor.title || mentor.company) && (
                        <p className="truncate text-xs text-muted-foreground">
                          {[mentor.title, mentor.company].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 space-y-2 border-t border-border pt-5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Date</span>
                      <span className="font-medium text-foreground">{selectedDayLabel}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Time</span>
                      <span className="font-medium text-foreground">{selectedTime ?? '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Duration</span>
                      <span className="font-medium text-foreground">{duration} min</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Focus</span>
                      <span className="max-w-[55%] text-right font-medium text-foreground">{topic}</span>
                    </div>
                  </div>

                  {price != null && mentor.hourlyRate != null && (
                    <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                      <span className="text-sm text-muted-foreground">Total</span>
                      <div className="text-right">
                        <span className="font-display text-xl font-semibold text-foreground">${price}</span>
                        <Badge variant="secondary" className="ml-2">
                          {mentor.hourlyRate}/hr
                        </Badge>
                      </div>
                    </div>
                  )}

                  <Button
                    className="mt-5 w-full"
                    size="lg"
                    disabled={!canConfirm || isSubmitting}
                    onClick={() => void handleConfirm()}
                  >
                    {isSubmitting ? 'Submitting…' : 'Confirm booking'}
                  </Button>
                  {submitError && (
                    <p role="alert" className="mt-2 text-center text-xs text-destructive">
                      {submitError}
                    </p>
                  )}
                  {!canConfirm && (
                    <p className="mt-2 text-center text-xs text-muted-foreground">
                      Select a time slot to continue.
                    </p>
                  )}
                </CardContent>
              </Card>
            </aside>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
