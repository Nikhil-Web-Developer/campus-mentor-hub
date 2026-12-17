import { auth, clerkClient } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';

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

  if (existingRole === 'student' || existingRole === 'mentor') {
    redirect('/auth/redirect');
  }

  await client.users.updateUserMetadata(userId, {
    publicMetadata: { role },
  });

  redirect('/auth/redirect');
}
