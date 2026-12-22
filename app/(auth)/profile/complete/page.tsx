import { auth, clerkClient } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { ProfileCompletionForm } from '@/components/profile-completion-form';

export default async function ProfileCompletePage() {
  const { userId } = await auth();
  if (!userId) redirect('/login');

  const client = await clerkClient();
  const user = await client.users.getUser(userId);
  if (user.publicMetadata.role === 'mentor') {
    redirect('/auth/redirect');
  }
  if (user.firstName?.trim() && user.lastName?.trim()) {
    redirect('/auth/redirect');
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
        Complete your profile
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Add your first and last name to continue to your dashboard.
      </p>
      <ProfileCompletionForm
        firstName={user.firstName ?? ''}
        lastName={user.lastName ?? ''}
      />
    </main>
  );
}
