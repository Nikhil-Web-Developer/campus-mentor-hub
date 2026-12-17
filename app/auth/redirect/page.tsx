import { auth, clerkClient } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { RefreshSession } from './refresh-session';

export default async function AuthRedirectPage() {
  const { userId } = await auth();
  if (!userId) redirect('/login');

  const client = await clerkClient();
  const user = await client.users.getUser(userId);
  const role = user.publicMetadata.role;

  if (role === 'student') {
    return <RefreshSession destination="/dashboard/student" />;
  }
  if (role === 'mentor') {
    return <RefreshSession destination="/dashboard/mentor" />;
  }

  redirect('/signup/role');
}
