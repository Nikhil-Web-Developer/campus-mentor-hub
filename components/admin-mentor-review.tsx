'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { adminSetMentorStatus } from '@/app/admin/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';

export interface MentorReviewEntry {
  userId: string;
  name: string;
  username: string | null;
  headline: string | null;
  bio: string | null;
  company: string | null;
  jobTitle: string | null;
  skills: string[];
  hourlyRate: number | null;
  timezone: string | null;
  languages: string[];
  linkedinUrl: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
  yearsExperience: number | null;
  education: string | null;
  workEmail: string | null;
  whyMentor: string | null;
  availability: string[];
  submittedAt: string;
}

function safeExternalUrl(value: string | null, expectedHost?: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return null;
    if (expectedHost && url.hostname !== expectedHost && !url.hostname.endsWith(`.${expectedHost}`)) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

function DataLine({ label, value }: { label: string; value: string | number | null }) {
  if (value == null || value === '') return null;
  return (
    <div className="grid gap-1 sm:grid-cols-[150px_minmax(0,1fr)]">
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm text-foreground">{value}</dd>
    </div>
  );
}

export function AdminMentorReview({
  applications,
}: {
  applications: MentorReviewEntry[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [checklist, setChecklist] = useState<Record<string, boolean[]>>({});
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, { ok: boolean; message: string }>>({});

  function review(entry: MentorReviewEntry, status: 'approved' | 'rejected') {
    const reason = rejectionReasons[entry.userId] ?? '';
    startTransition(async () => {
      const result = await adminSetMentorStatus(entry.userId, status, reason);
      setMessages((current) => ({ ...current, [entry.userId]: result }));
      if (result.ok) {
        setRejecting(null);
        router.refresh();
      }
    });
  }

  if (applications.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        No submitted applications are awaiting review.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {applications.map((application) => {
        const checks = checklist[application.userId] ?? [false, false, false];
        const linkedIn = safeExternalUrl(application.linkedinUrl, 'linkedin.com');
        const github = safeExternalUrl(application.githubUrl, 'github.com');
        const portfolio = safeExternalUrl(application.portfolioUrl);

        return (
          <Card key={application.userId}>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle className="font-display text-xl">{application.name}</CardTitle>
                  {application.username && (
                    <p className="mt-1 text-sm text-muted-foreground">@{application.username}</p>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">
                    Submitted {new Date(application.submittedAt).toLocaleString()}
                  </p>
                </div>
                <Badge variant="secondary">Pending review</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <section>
                <h3 className="mb-3 font-semibold text-foreground">Public profile</h3>
                <dl className="space-y-2">
                  <DataLine label="Headline" value={application.headline} />
                  <DataLine label="Bio" value={application.bio} />
                  <DataLine label="Company" value={application.company} />
                  <DataLine label="Job title" value={application.jobTitle} />
                  <DataLine label="Skills" value={application.skills.join(', ')} />
                  <DataLine label="Hourly rate" value={application.hourlyRate == null ? null : `$${application.hourlyRate}`} />
                  <DataLine label="Time zone" value={application.timezone} />
                  <DataLine label="Languages" value={application.languages.join(', ')} />
                </dl>
              </section>

              <section className="border-t border-border pt-5">
                <h3 className="mb-3 font-semibold text-foreground">Private application</h3>
                <dl className="space-y-2">
                  <div className="grid gap-1 sm:grid-cols-[150px_minmax(0,1fr)]">
                    <dt className="text-sm font-medium text-muted-foreground">LinkedIn</dt>
                    <dd className="text-sm">
                      {linkedIn ? <a href={linkedIn} target="_blank" rel="noopener noreferrer" className="text-primary underline">Open profile</a> : '—'}
                    </dd>
                  </div>
                  {application.githubUrl && (
                    <div className="grid gap-1 sm:grid-cols-[150px_minmax(0,1fr)]">
                      <dt className="text-sm font-medium text-muted-foreground">GitHub</dt>
                      <dd className="text-sm">
                        {github ? <a href={github} target="_blank" rel="noopener noreferrer" className="text-primary underline">Open GitHub</a> : 'Invalid or non-HTTPS URL'}
                      </dd>
                    </div>
                  )}
                  {application.portfolioUrl && (
                    <div className="grid gap-1 sm:grid-cols-[150px_minmax(0,1fr)]">
                      <dt className="text-sm font-medium text-muted-foreground">Portfolio</dt>
                      <dd className="text-sm">
                        {portfolio ? <a href={portfolio} target="_blank" rel="noopener noreferrer" className="text-primary underline">Open portfolio</a> : 'Invalid or non-HTTPS URL'}
                      </dd>
                    </div>
                  )}
                  <DataLine label="Years experience" value={application.yearsExperience} />
                  <DataLine label="Education" value={application.education} />
                  <DataLine label="Work email" value={application.workEmail} />
                  <DataLine label="Why mentor" value={application.whyMentor} />
                  <DataLine label="Weekly availability" value={application.availability.join(', ')} />
                </dl>
              </section>

              <section className="rounded-lg bg-muted p-4">
                <h3 className="font-semibold text-foreground">Review checklist</h3>
                <div className="mt-3 space-y-3">
                  {[
                    'LinkedIn profile matches the applicant’s name and company',
                    'Work email domain matches the stated company',
                    'Years of experience are plausible for the stated role',
                  ].map((text, index) => (
                    <label key={text} className="flex items-start gap-2 text-sm text-foreground">
                      <input
                        type="checkbox"
                        checked={checks[index]}
                        onChange={(event) => {
                          const next = [...checks];
                          next[index] = event.target.checked;
                          setChecklist((current) => ({ ...current, [application.userId]: next }));
                        }}
                        className="mt-0.5 accent-primary"
                      />
                      {text}
                    </label>
                  ))}
                </div>
              </section>

              {rejecting === application.userId && (
                <div className="space-y-2">
                  <label htmlFor={`reject-reason-${application.userId}`} className="text-sm font-medium text-foreground">
                    Rejection reason (required)
                  </label>
                  <Textarea
                    id={`reject-reason-${application.userId}`}
                    value={rejectionReasons[application.userId] ?? ''}
                    onChange={(event) => setRejectionReasons((current) => ({
                      ...current,
                      [application.userId]: event.target.value,
                    }))}
                    rows={3}
                    maxLength={2000}
                  />
                </div>
              )}

              {messages[application.userId] && (
                <p
                  role={messages[application.userId].ok ? 'status' : 'alert'}
                  className={`text-sm ${messages[application.userId].ok ? 'text-emerald-700' : 'text-destructive'}`}
                >
                  {messages[application.userId].message}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                {rejecting === application.userId ? (
                  <>
                    <Button type="button" variant="outline" disabled={isPending} onClick={() => setRejecting(null)}>
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={isPending || !rejectionReasons[application.userId]?.trim() || !application.submittedAt}
                      onClick={() => review(application, 'rejected')}
                    >
                      {isPending ? 'Saving…' : 'Confirm rejection'}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => setRejecting(application.userId)}
                    >
                      Reject
                    </Button>
                    <Button
                      type="button"
                      disabled={isPending || !application.submittedAt}
                      onClick={() => review(application, 'approved')}
                    >
                      {isPending ? 'Saving…' : 'Approve'}
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
