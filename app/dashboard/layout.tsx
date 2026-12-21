import { auth, clerkClient } from '@clerk/nextjs/server';
import type { ReactNode } from 'react';
import { ensureUserProfile, resolveFullName } from '@/lib/supabase/ensure-profile';
import { createSupabaseServerClient } from '@/lib/supabase/server';

function isProfileRole(value: unknown): value is 'student' | 'mentor' {
  return value === 'student' || value === 'mentor';
}

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const { userId } = await auth();

  if (userId) {
    const client = await clerkClient();
    const user = await client.users.getUser(userId);
    const role = user.publicMetadata.role;

    if (isProfileRole(role)) {
      const primaryEmail =
        user.emailAddresses.find((email) => email.id === user.primaryEmailAddressId)
          ?.emailAddress ?? null;
      const fullName = resolveFullName({
        fullName: user.fullName,
        firstName: user.firstName,
        lastName: user.lastName,
        primaryEmail,
      });

      if (fullName) {
        let syncError: string | null = null;
        const supabase = createSupabaseServerClient();
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('user_id', userId)
          .maybeSingle();

        if (error) {
          console.error(`Could not check the profile name: ${error.message}`);
          syncError = `Could not check the profile name: ${error.message}`;
        } else if (profile?.full_name !== fullName) {
          try {
            await ensureUserProfile({
              userId,
              role,
              fullName: user.fullName,
              firstName: user.firstName,
              lastName: user.lastName,
              primaryEmail,
              avatarUrl: user.imageUrl,
            });
          } catch (profileError) {
            syncError =
              profileError instanceof Error
                ? profileError.message
                : 'An unknown profile name sync error occurred.';
          }
        }

        return (
          <>
            {syncError && (
              <p role="alert" className="border-b border-destructive/30 bg-destructive/5 p-3 text-center text-sm text-destructive">
                Profile update issue: {syncError}
              </p>
            )}
            {children}
          </>
        );
      }
    }
  }

  return children;
}
