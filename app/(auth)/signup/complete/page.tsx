import { auth, clerkClient } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ensureUserProfile } from '@/lib/supabase/ensure-profile';

interface SignupCompletePageProps {
  searchParams: Promise<{ role?: string }>;
}

export default async function SignupCompletePage(props: SignupCompletePageProps) {
  const searchParams = await props.searchParams;
  const { userId } = await auth();
  if (!userId) redirect('/login');

  const role = searchParams.role;
  if (role !== 'student' && role !== 'mentor') redirect('/signup/role');

  const client = await clerkClient();
  const user = await client.users.getUser(userId);
  const existingRole = user.publicMetadata.role;
  const assignedRole =
    existingRole === 'student' || existingRole === 'mentor' ? existingRole : role;

  if (existingRole !== 'student' && existingRole !== 'mentor') {
    await client.users.updateUserMetadata(userId, {
      publicMetadata: { role },
    });
  }

  try {
    await ensureUserProfile({
      userId,
      role: assignedRole,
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
        <Link
          className="mt-4 inline-block text-blue-700 underline"
          href={`/signup/complete?role=${assignedRole}`}
        >
          Retry profile setup
        </Link>
      </main>
    );
  }

  redirect('/auth/redirect');
}
