import { notFound } from 'next/navigation';
import Link from 'next/link';
import {
  Award,
  BadgeCheck,
  Calendar,
  Clock,
  Globe2,
  GraduationCap,
  Languages,
  MessageSquare,
  Star,
  Video,
} from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { MentorCard } from '@/components/mentor-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { getApprovedMentors } from '@/lib/supabase/mentors';

interface MentorProfileProps {
  params: Promise<{ mentorId: string }>;
}

export default async function MentorProfilePage(props: MentorProfileProps) {
  const { mentorId } = await props.params;
  const result = await getApprovedMentors();

  if (result.error) {
    return (
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center text-sm text-destructive">
            Mentor profile could not be loaded. {result.error}
          </p>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const mentor = result.mentors.find((item) => item.id === mentorId);
  if (!mentor) notFound();

  const initials = mentor.name
    .split(' ')
    .map((namePart) => namePart[0])
    .join('');
  const related = result.mentors.filter((item) => item.id !== mentor.id).slice(0, 3);
  const position = [mentor.title, mentor.company].filter(Boolean).join(' · ');
  const experience = [
    mentor.experienceYears != null ? `${mentor.experienceYears} years in the industry` : null,
    position ? `currently ${position}` : null,
  ].filter(Boolean).join(', ');

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        <div className="mx-auto w-full max-w-6xl min-w-0 px-4 py-8 sm:px-6">
          <Link href="/dashboard/student" className="text-sm font-medium text-muted-foreground hover:text-foreground">
            ← Back to mentors
          </Link>

          <div className="mt-6 grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-6">
              <Card>
                <CardContent className="p-6 sm:p-8">
                  <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                    <Avatar className="h-24 w-24 border-2 border-border sm:h-28 sm:w-28">
                      {mentor.avatarUrl && <AvatarImage src={mentor.avatarUrl} alt={mentor.name} />}
                      <AvatarFallback className="bg-primary/10 font-display text-2xl text-primary">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                          {mentor.name}
                        </h1>
                        <BadgeCheck className="h-5 w-5 text-accent" />
                      </div>
                      {position && <p className="mt-1 text-sm font-medium text-foreground">{position}</p>}
                      {(mentor.rating != null || mentor.reviewsCount != null || mentor.sessionsCompleted != null || mentor.timezone) && (
                        <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                          {mentor.rating != null && (
                            <span className="flex items-center gap-1">
                              <Star className="h-4 w-4 fill-warning text-warning" />
                              <strong className="text-foreground">{mentor.rating.toFixed(1)}</strong>
                              {mentor.reviewsCount != null && `(${mentor.reviewsCount})`}
                            </span>
                          )}
                          {mentor.rating == null && mentor.reviewsCount != null && (
                            <span>{mentor.reviewsCount} reviews</span>
                          )}
                          {mentor.sessionsCompleted != null && (
                            <span className="flex items-center gap-1">
                              <Video className="h-4 w-4" /> {mentor.sessionsCompleted} sessions
                            </span>
                          )}
                          {mentor.timezone && (
                            <span className="flex items-center gap-1">
                              <Globe2 className="h-4 w-4" /> {mentor.timezone}
                            </span>
                          )}
                        </div>
                      )}
                      {mentor.headline && (
                        <p className="mt-4 text-base leading-relaxed text-foreground">{mentor.headline}</p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {(mentor.bio || mentor.skills.length > 0) && (
                <Card>
                  <CardHeader>
                    <CardTitle className="font-display text-lg">About</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {mentor.bio && <p className="text-sm leading-relaxed text-foreground">{mentor.bio}</p>}
                    {mentor.bio && mentor.skills.length > 0 && <Separator className="my-6" />}
                    {mentor.skills.length > 0 && (
                      <>
                        <h3 className="font-display text-base font-semibold text-foreground">
                          Areas of expertise
                        </h3>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {mentor.skills.map((skill) => (
                            <span key={skill} className="rounded-full bg-secondary px-3 py-1.5 text-sm">
                              {skill}
                            </span>
                          ))}
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              )}

              <div className="grid gap-6 sm:grid-cols-2">
                {experience && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 font-display text-lg">
                        <Award className="h-5 w-5 text-primary" /> Experience
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-foreground">{experience}.</p>
                    </CardContent>
                  </Card>
                )}
                {mentor.education && mentor.education.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 font-display text-lg">
                        <GraduationCap className="h-5 w-5 text-primary" /> Education
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-4">
                        {mentor.education.map((education) => (
                          <li key={`${education.degree}-${education.school}`} className="text-sm">
                            <p className="font-medium text-foreground">{education.degree}</p>
                            <p className="text-muted-foreground">
                              {education.school}{education.year ? ` · ${education.year}` : ''}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>

            <aside className="min-w-0 space-y-5 lg:sticky lg:top-24 lg:self-start">
              <Card>
                <CardContent className="p-6">
                  {mentor.hourlyRate != null && (
                    <>
                      <div className="flex items-baseline gap-1">
                        <span className="font-display text-3xl font-semibold text-foreground">
                          ${mentor.hourlyRate}
                        </span>
                        <span className="text-muted-foreground">/ hour</span>
                      </div>
                    </>
                  )}
                  <Button className="mt-5 w-full" size="lg" asChild>
                    <Link href={`/book/${mentor.id}`}>
                      <Calendar className="mr-2 h-4 w-4" /> Book a session
                    </Link>
                  </Button>
                  <Button variant="outline" className="mt-2 w-full bg-white">
                    <MessageSquare className="mr-2 h-4 w-4" /> Send message
                  </Button>
                  {mentor.languages && mentor.languages.length > 0 && (
                    <>
                      <Separator className="my-5" />
                      <ul className="space-y-3 text-sm">
                        <li className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-muted-foreground">
                            <Languages className="h-4 w-4" /> Languages
                          </span>
                          <span className="text-right font-medium text-foreground">
                            {mentor.languages.join(', ')}
                          </span>
                        </li>
                        {mentor.timezone && (
                          <li className="flex flex-wrap items-center justify-between gap-2">
                            <span className="flex items-center gap-2 text-muted-foreground">
                              <Clock className="h-4 w-4" /> Time zone
                            </span>
                            <span className="font-medium text-foreground">{mentor.timezone}</span>
                          </li>
                        )}
                      </ul>
                    </>
                  )}
                </CardContent>
              </Card>
            </aside>
          </div>

          {related.length > 0 && (
            <section className="mt-14">
              <h2 className="font-display text-xl font-semibold text-foreground">
                Similar mentors
              </h2>
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {related.map((item) => (
                  <MentorCard key={item.id} mentor={item} />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
