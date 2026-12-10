'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Briefcase, GraduationCap } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

const roles = [
  {
    role: 'student' as const,
    icon: GraduationCap,
    title: "I'm a student",
    description: 'Find a mentor, book sessions, and get career guidance.',
    href: '/signup/student',
  },
  {
    role: 'mentor' as const,
    icon: Briefcase,
    title: "I'm a mentor",
    description: 'Share your experience, set your rates, and earn on your schedule.',
    href: '/signup/mentor',
  },
];

export default function RoleSelectPage() {
  const router = useRouter();

  return (
    <div>
      <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        How will you use MentorBridge?
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Choose your role to create the right account. You can always add the other role later.
      </p>
      <div className="mt-8 space-y-4">
        {roles.map((r) => (
          <Card
            key={r.role}
            className="group cursor-pointer transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
            onClick={() => router.push(r.href)}
          >
            <CardContent className="flex items-center gap-4 p-5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <r.icon className="h-6 w-6" />
              </span>
              <div className="flex-1">
                <h3 className="font-display text-base font-semibold text-foreground">{r.title}</h3>
                <p className="mt-0.5 text-sm text-muted-foreground">{r.description}</p>
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Just exploring?{' '}
        <Link href="/#mentors" className="font-medium text-accent hover:underline">
          Browse mentors first
        </Link>
      </p>
    </div>
  );
}
