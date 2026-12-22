import { auth, clerkClient } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ensureUserProfile } from '@/lib/supabase/ensure-profile';
import { RefreshSession } from './refresh-session';

export default async function AuthRedirectPage() {
  const { userId } = await auth();
  if (!userId) redirect('/login');

  const client = await clerkClient();
  const user = await client.users.getUser(userId);
  const role = user.publicMetadata.role;

  if (role !== 'student' && role !== 'mentor') {
    redirect('/signup/role');
  }

  if (role !== 'mentor' && (!user.firstName?.trim() || !user.lastName?.trim())) {
    redirect('/profile/complete');
  }

  try {
    await ensureUserProfile({
      userId,
      role,
      fullName: user.fullName,
      firstName: user.firstName,
      lastName: user.lastName,
      primaryEmail:
        user.emailAddresses.find((email) => email.id === user.primaryEmailAddressId)
          ?.emailAddress ?? null,
      avatarUrl: user.imageUrl,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'An unknown profile setup error occurred.';

    return (
      <main className="mx-auto max-w-2xl p-8">
        <h1 className="text-xl font-semibold">Profile setup failed</h1>
        <p className="mt-4 break-words text-red-700" role="alert">
          We could not save your profile: {message}
        </p>
        <Link className="mt-4 inline-block text-blue-700 underline" href="/auth/redirect">
          Retry profile setup
        </Link>
      </main>
    );
  }

  if (role === 'student') {
    return <RefreshSession destination="/dashboard/student" />;
  }
  return <RefreshSession destination="/dashboard/mentor" />;
}
