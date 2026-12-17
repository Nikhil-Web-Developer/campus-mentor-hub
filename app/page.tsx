import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  Code2,
  Globe2,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Video,
  Wallet,
} from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { MentorCard } from '@/components/mentor-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { mentors, testimonials } from '@/lib/data';

const steps = [
  {
    icon: Target,
    title: 'Find your mentor',
    description:
      'Filter by skill, industry, or university. Every mentor is vetted and reviewed by students like you.',
  },
  {
    icon: CalendarCheck,
    title: 'Book a session',
    description:
      'Pick a time that fits your schedule from your mentor\u2019s live availability and confirm in seconds.',
  },
  {
    icon: Video,
    title: 'Meet 1-on-1',
    description:
      'Join a private room with video, chat, and a shared code editor built for real collaboration.',
  },
  {
    icon: Sparkles,
    title: 'Grow faster',
    description:
      'Leave every session with a concrete plan, reviewed work, and a mentor who knows your goals.',
  },
];

const benefits = [
  {
    icon: BadgeCheck,
    title: 'Vetted mentors only',
    description: 'Every mentor is manually reviewed for real industry experience before going live.',
  },
  {
    icon: Code2,
    title: 'Built-in code collaboration',
    description: 'A shared editor with syntax highlighting and a runnable output panel comes standard in every session.',
  },
  {
    icon: Globe2,
    title: 'Mentors across time zones',
    description: 'Book someone awake right now. Availability is shown in your local time.',
  },
  {
    icon: MessagesSquare,
    title: 'Messages between sessions',
    description: 'Keep the conversation going with private chat attached to each mentorship.',
  },
  {
    icon: Wallet,
    title: 'Student-friendly pricing',
    description: 'Sessions start at $25/hour. No subscriptions, no booking fees.',
  },
  {
    icon: ShieldCheck,
    title: 'Satisfaction guarantee',
    description: 'Not a fit after your first session? We refund it, no questions asked.',
  },
];

export default async function LandingPage() {
  const { userId, sessionClaims } = await auth();
  const role = sessionClaims?.metadata?.role;
  const dashboardHref =
    role === 'student'
      ? '/dashboard/student'
      : role === 'mentor'
        ? '/dashboard/mentor'
        : null;
  const featured = mentors.filter((m) => m.isFeatured);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        {!userId ? (
          <section className="grid-bg relative overflow-hidden border-b border-border">
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/60 to-background" />
            <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-20 sm:px-6 sm:pb-24 sm:pt-28">
              <div className="mx-auto max-w-3xl text-center">
                <Badge variant="secondary" className="mb-5 gap-1.5 border border-primary/20 bg-white px-3 py-1 text-primary">
                  <Star className="h-3.5 w-3.5 fill-warning text-warning" />
                  Trusted by 2,400+ students at 180+ universities
                </Badge>
                <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                  Learn from someone who has{' '}
                  <span className="text-accent">already made it</span>
                </h1>
                <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                  Office Hours pairs college students with vetted industry mentors for private
                  1-on-1 sessions — complete with video calls, chat, and a shared code editor.
                </p>
                <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Button size="lg" className="w-full sm:w-auto" asChild>
                    <Link href="/signup/role">
                      Find my mentor <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                  <Button size="lg" variant="outline" className="w-full bg-white sm:w-auto" asChild>
                    <Link href="/signup/mentor">Become a mentor</Link>
                  </Button>
                </div>
                <p className="mt-4 text-xs text-muted-foreground">
                  Free to browse · Sessions from $25/hour · First-session guarantee
                </p>
              </div>

              <div className="mx-auto mt-14 grid max-w-4xl grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { value: '2,400+', label: 'Students mentored' },
                  { value: '850+', label: 'Vetted mentors' },
                  { value: '19k', label: 'Sessions held' },
                  { value: '4.9', label: 'Average rating' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-border bg-white/90 p-4 text-center shadow-sm"
                  >
                    <div className="font-display text-2xl font-semibold text-foreground">{stat.value}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : dashboardHref ? (
          <section className="px-4 py-7 sm:px-6">
            <div
              className="signed-in-welcome-strip mx-auto flex max-w-6xl flex-col gap-4 rounded-2xl p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-7"
              data-role={role}
            >
              <div>
                <p className="font-display text-xl font-semibold tracking-tight text-foreground">
                  Welcome back
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <span
                    className="signed-in-role-badge inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold"
                    data-role={role}
                  >
                    {role === 'student' ? 'Student' : 'Mentor'}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    Continue your mentorship journey.
                  </span>
                </div>
              </div>
              <Button size="lg" className="shrink-0" asChild>
                <Link href={dashboardHref}>Go to my dashboard</Link>
              </Button>
            </div>
          </section>
        ) : null}

        {/* How it works */}
        <section id="how-it-works" className="border-b border-border py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <span className="section-label">How it works</span>
              <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Four steps to your first session
              </h2>
              <p className="mt-3 text-muted-foreground">
                No long applications, no waiting lists. Most students book their first session
                within a day of signing up.
              </p>
            </div>
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step, i) => (
                <Card key={step.title} className="relative overflow-hidden">
                  <CardContent className="p-6">
                    <span className="absolute right-4 top-4 font-display text-4xl font-semibold text-muted/80">
                      {i + 1}
                    </span>
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <step.icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 font-display text-base font-semibold text-foreground">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {step.description}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Benefits */}
        <section id="benefits" className="border-b border-border bg-white py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <span className="section-label">Why Office Hours</span>
              <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Everything a mentorship needs, in one place
              </h2>
            </div>
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {benefits.map((benefit) => (
                <div
                  key={benefit.title}
                  className="flex gap-4 rounded-xl border border-border p-6 transition-colors hover:border-primary/40"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                    <benefit.icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-foreground">
                      {benefit.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {benefit.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Featured mentors */}
        <section id="mentors" className="border-b border-border py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="section-label">Featured mentors</span>
                <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                  Meet a few of our mentors
                </h2>
              </div>
              <Button variant="outline" asChild>
                <Link href="/dashboard/student">
                  Browse all mentors <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((mentor) => (
                <MentorCard key={mentor.id} mentor={mentor} />
              ))}
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section id="testimonials" className="border-b border-border bg-white py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <span className="section-label">Testimonials</span>
              <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Students who found their edge
              </h2>
            </div>
            <div className="mt-12 grid gap-6 lg:grid-cols-3">
              {testimonials.map((t) => (
                <Card key={t.id} className="flex flex-col">
                  <CardContent className="flex flex-1 flex-col p-6">
                    <div className="flex gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className="h-4 w-4 fill-warning text-warning" />
                      ))}
                    </div>
                    <p className="mt-4 flex-1 text-sm leading-relaxed text-foreground">
                      “{t.quote}”
                    </p>
                    <div className="mt-6 flex items-center gap-3">
                      <Avatar className="h-10 w-10">
                        <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
                          {t.initials}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="text-sm font-semibold text-foreground">{t.name}</div>
                        <div className="text-xs text-muted-foreground">{t.role}</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-b border-border bg-white py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <span className="section-label">FAQ</span>
              <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Frequently asked questions
              </h2>
            </div>
            <div className="mx-auto mt-10 max-w-3xl space-y-4">
              {[
                {
                  question: 'What is Office Hours?',
                  answer:
                    'Office Hours connects college students with vetted industry mentors for private one-on-one sessions.',
                },
                {
                  question: 'What can I do in a mentoring session?',
                  answer:
                    'You can meet over video, chat privately, and use a shared code editor to work through projects and career goals.',
                },
                {
                  question: 'How much does a session cost?',
                  answer:
                    'Sessions start at $25 per hour, with each mentor setting an individual rate.',
                },
                {
                  question: 'Can I become a mentor?',
                  answer:
                    'Yes. Experienced professionals can apply, set their own availability and rates, and mentor students on their schedule.',
                },
              ].map((item) => (
                <div key={item.question} className="rounded-xl border border-border p-5">
                  <h3 className="font-display text-base font-semibold text-foreground">
                    {item.question}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.answer}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Mentor CTA */}
        <section className="py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="relative overflow-hidden rounded-2xl bg-primary px-6 py-14 text-center sm:px-12">
              <div className="grid-bg absolute inset-0 opacity-20" />
              <div className="relative">
                <h2 className="mx-auto max-w-2xl font-display text-3xl font-semibold tracking-tight text-primary-foreground sm:text-4xl">
                  Been through it? Pass it on.
                </h2>
                <p className="mx-auto mt-3 max-w-xl text-primary-foreground/80">
                  Earn $30–$70 per hour mentoring students, set your own availability, and use
                  our room tooling for free.
                </p>
                <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Button size="lg" variant="secondary" className="w-full sm:w-auto" asChild>
                    <Link href="/signup/mentor">Apply as a mentor</Link>
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="w-full border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 sm:w-auto"
                    asChild
                  >
                    <Link href="/dashboard/mentor">See the mentor dashboard</Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
