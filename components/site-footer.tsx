import Link from 'next/link';
import { Landmark, Github, Linkedin, Twitter } from 'lucide-react';

const columns = [
  {
    title: 'Platform',
    links: [
      { label: 'Find a mentor', href: '/#mentors' },
      { label: 'How it works', href: '/#how-it-works' },
      { label: 'For mentors', href: '/signup/mentor' },
      { label: 'Pricing', href: '/#benefits' },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Log in', href: '/login' },
      { label: 'Student signup', href: '/signup/student' },
      { label: 'Mentor signup', href: '/signup/mentor' },
      { label: 'Student dashboard', href: '/dashboard/student' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { label: 'Mentor dashboard', href: '/dashboard/mentor' },
      { label: 'Sample mentor profile', href: '/mentors/sarah-chen' },
      { label: 'Testimonials', href: '/#testimonials' },
      { label: 'FAQ', href: '/#faq' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Landmark className="h-4.5 w-4.5" strokeWidth={2.2} />
              </span>
              <span className="font-display text-lg font-semibold text-foreground">MentorBridge</span>
            </div>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
              Private 1-on-1 mentorship for college students. Learn from people who have
              already made the journey.
            </p>
            <div className="mt-4 flex gap-3">
              {[Twitter, Github, Linkedin].map((Icon, i) => (
                <span
                  key={i}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  <Icon className="h-4 w-4" />
                </span>
              ))}
            </div>
          </div>
          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="text-sm font-semibold text-foreground">{col.title}</h3>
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
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-border pt-6 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} MentorBridge. All rights reserved.
          </p>
          <p className="text-xs text-muted-foreground">Built for students, by mentors.</p>
        </div>
      </div>
    </footer>
  );
}
