'use client';

import Link from 'next/link';
import { useUser } from '@clerk/nextjs';
import { ArrowLeft } from 'lucide-react';
import { DashboardUser } from '@/components/dashboard-user';
import { SampleDataNotice } from '@/components/sample-data-notice';

interface DashboardShellProps {
  role: 'student' | 'mentor';
  title: string;
  subtitle?: string;
  backHref: string;
  backLabel: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function DashboardShell({
  role,
  title,
  subtitle,
  backHref,
  backLabel,
  actions,
  children,
}: DashboardShellProps) {
  const { user } = useUser();
  const firstName = user?.firstName?.trim();

  return (
    <div className="dashboard-shell w-full min-w-0" data-role={role}>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> {backLabel}
          </Link>
          <div className="flex w-full min-w-0 flex-wrap items-center justify-end gap-3 sm:w-auto sm:flex-nowrap">
            {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
            <div className="shrink-0">
              <DashboardUser />
            </div>
          </div>
        </div>

        <section className="dashboard-welcome-banner mt-6 rounded-2xl p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{title}</p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Welcome back{firstName ? `, ${firstName}` : ''}
          </h1>
          {subtitle && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{subtitle}</p>}
        </section>

        <SampleDataNotice className="mt-4" />
        <div className="mt-8 min-w-0">{children}</div>
      </div>
    </div>
  );
}
