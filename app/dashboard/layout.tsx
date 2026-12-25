import { auth, clerkClient } from '@clerk/nextjs/server';
import { after } from 'next/server';
import type { ReactNode } from 'react';
import { ensureUserProfile } from '@/lib/supabase/ensure-profile';

function isProfileRole(value: unknown): value is 'student' | 'mentor' {
  return value === 'student' || value === 'mentor';
}

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const { userId } = await auth();

  if (userId) {
    // Name/profile reconciliation happens after the dashboard response and uses
    // Clerk-verified service-role access, so an expired Supabase user JWT can't
    // block the dashboard or mentor application section.
    after(async () => {
      try {
        const client = await clerkClient();
        const user = await client.users.getUser(userId);
        const role = user.publicMetadata.role;
        if (!isProfileRole(role)) return;

        await ensureUserProfile({
          userId,
          role,
          fullName: user.fullName,
          firstName: user.firstName,
          lastName: user.lastName,
          primaryEmail: user.emailAddresses.find((email) => email.id === user.primaryEmailAddressId)?.emailAddress ?? null,
          avatarUrl: user.imageUrl,
        });
      } catch (error) {
        console.error(
          'Background dashboard profile sync failed:',
          error instanceof Error ? error.message : 'Unknown profile sync error.'
        );
      }
    });
  }

  return children;
}
