'use client';

import { useUser, UserButton } from '@clerk/nextjs';
import { LayoutDashboard } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

interface DashboardUserProps {
  compact?: boolean;
}

export function DashboardUser({
  compact = false,
}: DashboardUserProps) {
  const { isLoaded, isSignedIn, user } = useUser();

  if (!isLoaded) {
    return (
      <div className={`flex items-center ${compact ? 'gap-2' : 'gap-3'}`} aria-label="Loading user details">
        <Skeleton className="h-8 w-8 rounded-full" />
        <div className="space-y-2">
          <Skeleton className={`h-4 ${compact ? 'w-16 sm:w-24' : 'w-28'}`} />
          {!compact && <Skeleton className="h-3 w-36" />}
        </div>
      </div>
    );
  }

  if (!isSignedIn || !user) return null;

  const email = user.primaryEmailAddress?.emailAddress ?? '';
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  const name = user.fullName?.trim() || fullName || email.split('@')[0] || 'User';
  const role = user.publicMetadata.role;
  const roleLabel = role === 'student' ? 'Student' : role === 'mentor' ? 'Mentor' : null;
  const dashboardHref = role === 'student' ? '/dashboard/student' : role === 'mentor' ? '/dashboard/mentor' : null;

  return (
    <div className={`flex min-w-0 items-center ${compact ? 'gap-2' : 'gap-3'}`}>
      <UserButton>
        {dashboardHref && (
          <UserButton.MenuItems>
            <UserButton.Link
              label="Dashboard"
              labelIcon={<LayoutDashboard className="h-4 w-4" />}
              href={dashboardHref}
            />
          </UserButton.MenuItems>
        )}
      </UserButton>
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`${compact ? 'max-w-14 sm:max-w-32' : 'max-w-32 sm:max-w-48'} truncate text-sm font-semibold text-foreground`}
          >
            {name}
          </span>
          {roleLabel && (
            <Badge
              variant="secondary"
              data-role={role === 'student' || role === 'mentor' ? role : undefined}
              className="dashboard-role-badge shrink-0"
            >
              {roleLabel}
            </Badge>
          )}
        </div>
        <p className={`${compact ? 'max-w-40' : 'max-w-48'} truncate text-xs text-muted-foreground`}>
          {email}
        </p>
      </div>
    </div>
  );
}
