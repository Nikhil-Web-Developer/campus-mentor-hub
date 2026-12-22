import { auth, clerkClient } from '@clerk/nextjs/server';
import { RoomShell } from '@/components/room/room-shell';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { RoomMessage } from '@/components/room/chat-panel';

interface RoomPageProps {
  params: Promise<{ sessionId: string }>;
}

export default async function RoomPage({ params }: RoomPageProps) {
  const { sessionId } = await params;
  const { userId, getToken } = await auth();
  if (!userId) return <RoomUnavailable />;

  const token = await getToken();
  if (!token) {
    throw new Error('Could not verify the Clerk session token for this room.');
  }
  const supabase = createSupabaseServerClient(token);

  const { data: session, error: sessionError } = await supabase
    .from('sessions')
    .select('id,mentor_id,student_id,starts_at,duration_min,topic,notes,status')
    .eq('id', sessionId)
    .maybeSingle();

  if (sessionError) {
    console.error(`Could not load room session ${sessionId}: ${sessionError.message}`);
    throw new Error(`Could not load room session: ${sessionError.message}`);
  }

  if (!session || (session.mentor_id !== userId && session.student_id !== userId)) {
    return <RoomUnavailable />;
  }

  if (session.status !== 'accepted') {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <p role="status" className="text-center text-sm text-muted-foreground">
          This session must be accepted before its room can be joined.
        </p>
      </main>
    );
  }

  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('user_id,full_name')
    .in('user_id', [session.mentor_id, session.student_id]);

  if (profilesError) {
    console.error(`Could not load room participant profiles: ${profilesError.message}`);
    throw new Error(`Could not load room participant profiles: ${profilesError.message}`);
  }

  const profileMap = new Map(
    (profiles ?? []).map((profile) => [profile.user_id, profile])
  );
  const mentorProfile = profileMap.get(session.mentor_id);
  const studentProfile = profileMap.get(session.student_id);

  let currentUserName = '';

  try {
    const clerk = await clerkClient();
    const currentUser = await clerk.users.getUser(userId);
    const primaryEmail =
      currentUser.emailAddresses.find(
        (email) => email.id === currentUser.primaryEmailAddressId
      )?.emailAddress ?? null;
    currentUserName =
      currentUser.fullName?.trim() ||
      [currentUser.firstName, currentUser.lastName].filter(Boolean).join(' ').trim() ||
      primaryEmail?.split('@')[0] ||
      '';
  } catch (error) {
    console.error(
      'Could not load the Clerk user for the room; using the Supabase profile name instead.',
      error
    );
  }

  const mentorName = mentorProfile?.full_name?.trim() || 'Mentor';
  const studentName = studentProfile?.full_name?.trim() || 'Student';
  const isMentor = session.mentor_id === userId;
  const otherUserId = isMentor ? session.student_id : session.mentor_id;
  if (!currentUserName) {
    currentUserName = isMentor ? mentorName : studentName;
  }

  const otherProfile = profileMap.get(otherUserId);
  const otherUserName =
    otherProfile?.full_name?.trim() ||
    (isMentor ? studentName : mentorName);

  const leaveHref = isMentor ? '/dashboard/mentor' : '/dashboard/student';

  const { data: messages, error: messagesError } = await supabase
    .from('messages')
    .select('id,session_id,sender_id,body,created_at')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true });

  if (messagesError) {
    console.error(`Could not load messages for room ${sessionId}: ${messagesError.message}`);
    throw new Error(`Could not load room messages: ${messagesError.message}`);
  }

  const initialMessages = (messages ?? []) as RoomMessage[];
  const date = new Date(session.starts_at);
  const startTime = Number.isNaN(date.getTime())
    ? session.starts_at
    : date.toLocaleString([], {
        dateStyle: 'medium',
        timeStyle: 'short',
      });

  return (
    <RoomShell
      sessionId={session.id}
      currentUserId={userId}
      currentUserName={currentUserName}
      otherUserName={otherUserName}
      sessionTopic={session.topic}
      startTime={startTime}
      leaveHref={leaveHref}
      initialMessages={initialMessages}
    />
  );
}

function RoomUnavailable() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <h1 className="font-display text-xl font-semibold text-foreground">Room unavailable</h1>
    </main>
  );
}
