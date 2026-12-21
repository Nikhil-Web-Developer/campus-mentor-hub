'use client';

import { useEffect, useState } from 'react';
import {
  getMentorApplicationData,
  saveMentorApplication,
  type LoadMentorApplicationResult,
  type MentorApplicationActionResult,
} from '@/app/dashboard/mentor/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { MentorApplicationFormValues } from '@/lib/mentor-application-schema';

const emptyValues: MentorApplicationFormValues = {
  headline: '',
  bio: '',
  company: '',
  job_title: '',
  skills: [],
  hourly_rate: '',
  timezone: '',
  languages: [],
  linkedin_url: '',
  github_url: '',
  portfolio_url: '',
  years_experience: '',
  education: '',
  work_email: '',
  why_mentor: '',
};

function TagInput({
  label,
  name,
  tags,
  onChange,
  placeholder,
}: {
  label: string;
  name: 'skills' | 'languages';
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder: string;
}) {
  const [input, setInput] = useState('');

  function addTag(value: string) {
    const tag = value.trim();
    if (tag && !tags.some((existing) => existing.toLowerCase() === tag.toLowerCase())) {
      onChange([...tags, tag]);
    }
    setInput('');
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={`application-${name}`}>{label}</Label>
      <Input
        id={`application-${name}`}
        value={input}
        placeholder={placeholder}
        onChange={(event) => {
          const parts = event.target.value.split(',');
          if (parts.length === 1) {
            setInput(event.target.value);
            return;
          }
          const completed = parts.slice(0, -1).map((part) => part.trim()).filter(Boolean);
          const nextTags = [...tags];
          for (const tag of completed) {
            if (!nextTags.some((existing) => existing.toLowerCase() === tag.toLowerCase())) {
              nextTags.push(tag);
            }
          }
          onChange(nextTags);
          setInput(parts[parts.length - 1].trimStart());
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            addTag(input);
          }
        }}
        onBlur={() => input.trim() && addTag(input)}
      />
      <input type="hidden" name={name} value={JSON.stringify(tags)} />
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <button
              type="button"
              key={tag}
              onClick={() => onChange(tags.filter((existing) => existing !== tag))}
              className="rounded-full border border-border bg-muted px-3 py-1 text-xs text-foreground"
              aria-label={`Remove ${tag}`}
            >
              {tag} <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  name,
  value,
  onChange,
  type = 'text',
  placeholder,
  required = false,
}: {
  label: string;
  name: keyof MentorApplicationFormValues;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={`application-${name}`}>{label}</Label>
      <Input
        id={`application-${name}`}
        name={name}
        type={type}
        value={value}
        placeholder={placeholder}
        required={required}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function statusMessage(result: Extract<LoadMentorApplicationResult, { ok: true }>) {
  if (!result.submittedAt) {
    return {
      title: 'Complete your application',
      description: 'Save a draft at any time, or submit the completed form for review.',
      style: 'border-border bg-white text-foreground',
    };
  }
  if (result.status === 'approved') {
    return {
      title: 'Application approved',
      description: 'Your mentor profile is approved. You can continue editing your public profile.',
      style: 'border-emerald-200 bg-emerald-50 text-emerald-950',
    };
  }
  if (result.status === 'rejected') {
    return {
      title: 'Changes requested',
      description: result.rejectionReason || 'Please update your application and submit it again.',
      style: 'border-amber-200 bg-amber-50 text-amber-950',
    };
  }
  return {
    title: 'Under review',
    description: 'Your submitted application is waiting for the review team.',
    style: 'border-blue-200 bg-blue-50 text-blue-950',
  };
}

export function MentorApplicationSection() {
  const [values, setValues] = useState<MentorApplicationFormValues>(emptyValues);
  const [application, setApplication] = useState<LoadMentorApplicationResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<MentorApplicationActionResult | null>(null);

  useEffect(() => {
    let active = true;
    getMentorApplicationData()
      .then((result) => {
        if (!active) return;
        setApplication(result);
        if (result.ok) setValues(result.values);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setApplication({
          ok: false,
          error: error instanceof Error ? error.message : 'Could not load your application.',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function update<K extends keyof MentorApplicationFormValues>(
    key: K,
    value: MentorApplicationFormValues[K]
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function save(form: HTMLFormElement, mode: 'draft' | 'submit') {
    setSaving(true);
    setFeedback(null);
    try {
      const result = await saveMentorApplication(new FormData(form), mode);
      setFeedback(result);
      if (result.ok && mode === 'submit') {
        const refreshed = await getMentorApplicationData();
        setApplication(refreshed);
        if (refreshed.ok) setValues(refreshed.values);
      }
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Could not save your application.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="mentor-application" className="space-y-4">
      <div>
        <h2 className="font-display text-xl font-semibold text-foreground">Mentor application</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Complete your profile and submit it to the review team.
        </p>
      </div>

      {loading ? (
        <Card><CardContent className="p-6 text-sm text-muted-foreground" role="status">Loading your application…</CardContent></Card>
      ) : application && !application.ok ? (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          Could not load your application: {application.error}
        </p>
      ) : application?.ok ? (
        <>
          {(() => {
            const banner = statusMessage(application);
            return (
              <div className={`rounded-xl border p-4 ${banner.style}`}>
                <p className="font-semibold">{banner.title}</p>
                <p className="mt-1 text-sm">{banner.description}</p>
              </div>
            );
          })()}

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-lg">Your application details</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                className="space-y-8"
                onSubmit={(event) => event.preventDefault()}
              >
                <fieldset disabled={saving} className="space-y-5">
                  <section className="space-y-4">
                    <div>
                      <h3 className="font-semibold text-foreground">Public profile</h3>
                      <p className="text-sm text-muted-foreground">These details appear on your mentor profile.</p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Headline" name="headline" value={values.headline} onChange={(value) => update('headline', value)} />
                      <Field label="Company" name="company" value={values.company} onChange={(value) => update('company', value)} />
                      <Field label="Job title" name="job_title" value={values.job_title} onChange={(value) => update('job_title', value)} />
                      <Field label="Hourly rate (USD)" name="hourly_rate" value={values.hourly_rate} onChange={(value) => update('hourly_rate', value)} type="number" />
                      <Field label="Time zone" name="timezone" value={values.timezone} onChange={(value) => update('timezone', value)} placeholder="e.g. America/Los_Angeles" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="application-bio">Bio (at least 80 characters to submit)</Label>
                      <Textarea id="application-bio" name="bio" rows={5} value={values.bio} onChange={(event) => update('bio', event.target.value)} />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <TagInput label="Skills" name="skills" tags={values.skills} onChange={(tags) => update('skills', tags)} placeholder="Type a skill and press Enter" />
                      <TagInput label="Languages" name="languages" tags={values.languages} onChange={(languages) => update('languages', languages)} placeholder="Type a language and press Enter" />
                    </div>
                  </section>

                  <section className="space-y-4 border-t border-border pt-6">
                    <div>
                      <h3 className="font-semibold text-foreground">Private application</h3>
                      <p className="mt-1 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                        Only the review team can access these private details; students cannot see them.
                      </p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="LinkedIn URL (required to submit)" name="linkedin_url" value={values.linkedin_url} onChange={(value) => update('linkedin_url', value)} type="url" />
                      <Field label="GitHub URL" name="github_url" value={values.github_url} onChange={(value) => update('github_url', value)} type="url" />
                      <Field label="Portfolio URL" name="portfolio_url" value={values.portfolio_url} onChange={(value) => update('portfolio_url', value)} type="url" />
                      <Field label="Years of experience" name="years_experience" value={values.years_experience} onChange={(value) => update('years_experience', value)} type="number" />
                      <Field label="Work email" name="work_email" value={values.work_email} onChange={(value) => update('work_email', value)} type="email" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="application-education">Education</Label>
                      <Textarea id="application-education" name="education" rows={3} value={values.education} onChange={(event) => update('education', event.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="application-why_mentor">Why do you want to mentor?</Label>
                      <Textarea id="application-why_mentor" name="why_mentor" rows={4} value={values.why_mentor} onChange={(event) => update('why_mentor', event.target.value)} />
                    </div>
                  </section>
                </fieldset>

                {feedback && (
                  <div
                    role={feedback.ok ? 'status' : 'alert'}
                    className={`rounded-lg border p-3 text-sm ${feedback.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-950' : 'border-destructive/30 bg-destructive/5 text-destructive'}`}
                  >
                    <p>{feedback.message}</p>
                    {feedback.errors && feedback.errors.length > 0 && (
                      <ul className="mt-2 list-inside list-disc">
                        {feedback.errors.map((error, index) => <li key={`${error}-${index}`}>{error}</li>)}
                      </ul>
                    )}
                  </div>
                )}

                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving}
                    onClick={(event) => {
                      const form = event.currentTarget.form;
                      if (form) void save(form, 'draft');
                    }}
                  >
                    {saving ? 'Saving…' : application.status === 'approved' ? 'Save changes' : 'Save draft'}
                  </Button>
                  {application.status !== 'approved' && (
                    <Button
                      type="button"
                      disabled={saving}
                      onClick={(event) => {
                        const form = event.currentTarget.form;
                        if (form) void save(form, 'submit');
                      }}
                    >
                      {saving ? 'Submitting…' : application.status === 'rejected' ? 'Resubmit for review' : 'Submit for review'}
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>
        </>
      ) : null}
    </section>
  );
}
