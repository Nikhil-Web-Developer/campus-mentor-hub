'use client';

import Link from 'next/link';
import { useUser } from '@clerk/nextjs';
import { Landmark } from 'lucide-react';

const platformLinks = [
  { label: 'Find a mentor', href: '/#mentors' },
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'Pricing', href: '/#benefits' },
];

const signedOutAccountLinks = [
  { label: 'Log in', href: '/login' },
  { label: 'Student signup', href: '/signup/student' },
  { label: 'Mentor signup', href: '/signup/mentor' },
];

const resourceLinks = [
  { label: 'Sample mentor profile', href: '/mentors/sarah-chen' },
  { label: 'Testimonials', href: '/#testimonials' },
  { label: 'FAQ', href: '/#faq' },
];

export function SiteFooter() {
  const { isLoaded, isSignedIn, user } = useUser();
  const role = user?.publicMetadata.role;
  const dashboardLink =
    role === 'student'
      ? { label: 'Student dashboard', href: '/dashboard/student' }
      : role === 'mentor'
        ? { label: 'Mentor dashboard', href: '/dashboard/mentor' }
        : null;

  const columns = [
    {
      title: 'Platform',
      links: [
        ...platformLinks,
        ...(isLoaded && !isSignedIn ? [{ label: 'For mentors', href: '/signup/mentor' }] : []),
      ],
    },
    {
      title: 'Account',
      links: isLoaded
        ? isSignedIn
          ? dashboardLink
            ? [dashboardLink]
            : []
          : signedOutAccountLinks
        : [],
    },
    { title: 'Resources', links: resourceLinks },
  ];

  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Landmark className="h-4.5 w-4.5" strokeWidth={2.2} />
              </span>
              <span className="font-display text-lg font-semibold text-foreground">Office Hours</span>
            </div>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
              Private 1-on-1 mentorship for college students. Learn from people who have
              already made the journey.
            </p>
          </div>
          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="text-sm font-semibold text-foreground">{col.title}</h3>
              {!isLoaded && col.title === 'Account' ? (
                <div aria-hidden="true" className="mt-3 space-y-2.5">
                  <div className="h-4 w-20 rounded bg-muted" />
                  <div className="h-4 w-28 rounded bg-muted" />
                  <div className="h-4 w-24 rounded bg-muted" />
                </div>
              ) : (
                <ul className="mt-3 space-y-2">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-border pt-6 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Office Hours. All rights reserved.
          </p>
          <p className="text-xs text-muted-foreground">Built for students, by mentors.</p>
        </div>
      </div>
    </footer>
  );
}
