'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Landmark, Menu, X } from 'lucide-react';
import { Show, SignInButton, SignUpButton } from '@clerk/nextjs';
import { DashboardUser } from '@/components/dashboard-user';
import { NotificationCenter } from '@/components/notification-center';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const navLinks = [
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#benefits', label: 'Benefits' },
  { href: '/mentors', label: 'Mentors' },
  { href: '/#testimonials', label: 'Testimonials' },
  { href: '/#faq', label: 'FAQ' },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2" onClick={() => setOpen(false)}>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Landmark className="h-4.5 w-4.5" strokeWidth={2.2} />
          </span>
          <span className="font-display text-lg font-semibold tracking-tight text-foreground">
            Office Hours
          </span>
        </Link>

        <nav className="hidden items-center gap-7 lg:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Show when="signed-out">
            <SignInButton mode="redirect">
              <Button variant="ghost">Log in</Button>
            </SignInButton>
            <SignUpButton mode="redirect">
              <Button>Get started</Button>
            </SignUpButton>
          </Show>
          <Show when="signed-in">
            <NotificationCenter />
            <DashboardUser />
          </Show>
        </div>

        <button
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-white text-foreground lg:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      <div className={cn('border-t border-border bg-white lg:hidden', open ? 'block' : 'hidden')}>
        <nav className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              {link.label}
            </Link>
          ))}
          <div className="mt-2 flex gap-2 px-3 pb-2">
            <Show when="signed-out">
              <SignInButton mode="redirect">
                <Button variant="outline" className="flex-1" onClick={() => setOpen(false)}>
                  Log in
                </Button>
              </SignInButton>
              <SignUpButton mode="redirect">
                <Button className="flex-1" onClick={() => setOpen(false)}>
                  Get started
                </Button>
              </SignUpButton>
            </Show>
            <Show when="signed-in">
              <NotificationCenter />
              <DashboardUser compact />
            </Show>
          </div>
        </nav>
      </div>
    </header>
  );
}
