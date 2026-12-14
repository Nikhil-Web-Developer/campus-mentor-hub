import { auth, clerkClient } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';

interface SignupCompletePageProps {
  searchParams: { role?: string };
}

export default async function SignupCompletePage({
  searchParams,
}: SignupCompletePageProps) {
  const { userId } = auth();
  if (!userId) redirect('/login');

  const role = searchParams.role;
  if (role !== 'student' && role !== 'mentor') redirect('/signup/role');

  const client = await clerkClient();
  const user = await client.users.getUser(userId);
  const existingRole = user.publicMetadata.role;

  if (existingRole === 'student' || existingRole === 'mentor') {
    redirect(existingRole === 'mentor' ? '/dashboard/mentor' : '/dashboard/student');
  }

  await client.users.updateUserMetadata(userId, {
    publicMetadata: { role },
  });

  redirect(role === 'mentor' ? '/dashboard/mentor' : '/dashboard/student');
}
