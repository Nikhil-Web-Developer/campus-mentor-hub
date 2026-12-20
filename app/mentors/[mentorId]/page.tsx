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
import { SampleDataNotice } from '@/components/sample-data-notice';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { mentors } from '@/lib/data';

interface MentorProfileProps {
  params: Promise<{ mentorId: string }>;
}

export function generateStaticParams() {
  return mentors.map((m) => ({ mentorId: m.id }));
}

export default async function MentorProfilePage(props: MentorProfileProps) {
  const params = await props.params;
  const mentor = mentors.find((m) => m.id === params.mentorId);
  if (!mentor) notFound();

  const initials = mentor.name
    .split(' ')
    .map((n) => n[0])
    .join('');
  const related = mentors.filter((m) => m.id !== mentor.id).slice(0, 3);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        <div className="mx-auto w-full max-w-6xl min-w-0 px-4 py-8 sm:px-6">
          <Link href="/dashboard/student" className="text-sm font-medium text-muted-foreground hover:text-foreground">
            ← Back to mentors
          </Link>

          <SampleDataNotice className="mt-4" />
          <div className="mt-6 grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            {/* Main column */}
            <div className="min-w-0 space-y-6">
              {/* Header card */}
              <Card>
                <CardContent className="p-6 sm:p-8">
                  <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                    <Avatar className="h-24 w-24 border-2 border-border sm:h-28 sm:w-28">
                      <AvatarImage src={mentor.avatarUrl} alt={mentor.name} />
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
                      <p className="mt-1 text-sm font-medium text-foreground">
                        {mentor.title} · {mentor.company}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Star className="h-4 w-4 fill-warning text-warning" />
                          <strong className="text-foreground">{mentor.rating.toFixed(1)}</strong>
                          ({mentor.reviewsCount} reviews)
                        </span>
                        <span className="flex items-center gap-1">
                          <Video className="h-4 w-4" /> {mentor.sessionsCompleted} sessions
                        </span>
                        <span className="flex items-center gap-1">
                          <Globe2 className="h-4 w-4" /> {mentor.timezone}
                        </span>
                      </div>
                      <p className="mt-4 text-base leading-relaxed text-foreground">
                        {mentor.headline}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* About */}
              <Card>
                <CardHeader>
                  <CardTitle className="font-display text-lg">About</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-foreground">{mentor.bio}</p>
                  <Separator className="my-6" />
                  <h3 className="font-display text-base font-semibold text-foreground">
                    Areas of expertise
                  </h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {mentor.skills.map((skill) => (
                      <Badge key={skill} variant="secondary" className="px-3 py-1.5 font-normal">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Experience & education */}
              <div className="grid gap-6 sm:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 font-display text-lg">
                      <Award className="h-5 w-5 text-primary" /> Experience
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-foreground">
                      {mentor.experienceYears} years in the industry, currently {mentor.title} at{' '}
                      {mentor.company}. Mentored {mentor.sessionsCompleted}+ sessions on
                      Office Hours.
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 font-display text-lg">
                      <GraduationCap className="h-5 w-5 text-primary" /> Education
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-4">
                      {mentor.education.map((e) => (
                        <li key={e.degree} className="text-sm">
                          <p className="font-medium text-foreground">{e.degree}</p>
                          <p className="text-muted-foreground">
                            {e.school} · {e.year}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Booking sidebar */}
            <aside className="min-w-0 space-y-5 lg:sticky lg:top-24 lg:self-start">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-baseline gap-1">
                    <span className="font-display text-3xl font-semibold text-foreground">
                      ${mentor.hourlyRate}
                    </span>
                    <span className="text-muted-foreground">/ hour</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Free rescheduling up to 12 hours before a session.
                  </p>
                  <Button className="mt-5 w-full" size="lg" asChild>
                    <Link href={`/book/${mentor.id}`}>
                      <Calendar className="mr-2 h-4 w-4" /> Book a session
                    </Link>
                  </Button>
                  <Button variant="outline" className="mt-2 w-full bg-white">
                    <MessageSquare className="mr-2 h-4 w-4" /> Send message
                  </Button>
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
                    <li className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <Clock className="h-4 w-4" /> Response time
                      </span>
                      <span className="font-medium text-foreground">~2 hours</span>
                    </li>
                    <li className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <Video className="h-4 w-4" /> Sessions held
                      </span>
                      <span className="font-medium text-foreground">{mentor.sessionsCompleted}</span>
                    </li>
                  </ul>
                </CardContent>
              </Card>
            </aside>
          </div>

          {/* Related mentors */}
          <section className="mt-14">
            <h2 className="font-display text-xl font-semibold text-foreground">
              Similar mentors
            </h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((m) => (
                <MentorCard key={m.id} mentor={m} />
              ))}
            </div>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
