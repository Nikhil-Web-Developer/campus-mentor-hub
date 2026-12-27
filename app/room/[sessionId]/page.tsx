import { auth, clerkClient } from '@clerk/nextjs/server';
import { RoomShell } from '@/components/room/room-shell';
import { RoomLoadFallback } from '@/components/room/room-load-fallback';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getSessionForParticipant } from '@/lib/supabase/session-access';
import type { RoomMessage } from '@/components/room/chat-panel';

interface RoomPageProps {
  params: Promise<{ sessionId: string }>;
}

export default async function RoomPage({ params }: RoomPageProps) {
  const { sessionId } = await params;
  const authStartedAt = Date.now();
  const { userId } = await auth();
  console.info('[room-page] Clerk auth timing', { durationMs: Date.now() - authStartedAt, authenticated: Boolean(userId) });
  if (!userId) {
    return <RoomUnavailable />;
  }

  const sessionQueryStartedAt = Date.now();
  const { session, error: sessionError } = await getSessionForParticipant(
    sessionId,
    userId,
    'id,mentor_id,student_id,status,starts_at,duration_min,topic'
  );
  console.info('[room-page] session query timing', { durationMs: Date.now() - sessionQueryStartedAt, failed: Boolean(sessionError) });

  if (sessionError) {
    console.error('[room-page] session lookup failed:', sessionError.message);
    return <RoomLoadFallback message="We couldn't load this session right now. Check your connection and retry." />;
  }
  if (!session) {
    return <RoomUnavailable />;
  }

  if (session.status !== 'accepted' && session.status !== 'confirmed') {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <p role="status" className="text-center text-sm text-muted-foreground">
          This session must be accepted before its room can be joined.
        </p>
      </main>
    );
  }

  const supabase = createSupabaseAdminClient();

  const profilesQueryStartedAt = Date.now();
  console.info('[room-page] participant profiles query started', { startedAt: profilesQueryStartedAt });
  let profiles: Array<{ user_id: string; full_name: string | null; avatar_url: string | null }> = [];
  let profilesError: unknown = null;
  try {
    const result = await supabase
      .from('profiles')
      .select('user_id,full_name,avatar_url')
      .in('user_id', [session.mentor_id, session.student_id]);
    profiles = result.data ?? [];
    profilesError = result.error;
  } catch (error) {
    profilesError = error;
  } finally {
    console.info('[room-page] participant profiles query finished', {
      durationMs: Date.now() - profilesQueryStartedAt,
      failed: Boolean(profilesError),
    });
  }

  if (profilesError) {
    const profileErrorDetails = profilesError && typeof profilesError === 'object'
      ? profilesError as { message?: unknown; stack?: unknown }
      : null;
    console.error('[room-page] participant profiles query failed', {
      raw: String(profilesError),
      message: profileErrorDetails?.message,
      stack: profileErrorDetails?.stack,
    });
  }

  const profileMap = new Map(
    (profiles ?? []).map((profile) => [profile.user_id, profile])
  );
  const mentorProfile = profileMap.get(session.mentor_id);
  const studentProfile = profileMap.get(session.student_id);
  const mentorAvatarUrl =
    typeof mentorProfile?.avatar_url === 'string' ? mentorProfile.avatar_url : '';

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

  const messagesQueryStartedAt = Date.now();
  const { data: messages, error: messagesError } = await supabase
    .from('messages')
    .select('id,session_id,sender_id,body,created_at')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true })
    .abortSignal(AbortSignal.timeout(10_000));
  console.info('[room-page] messages query timing', { durationMs: Date.now() - messagesQueryStartedAt, failed: Boolean(messagesError) });

  if (messagesError) {
    console.error(`Could not load messages for room ${sessionId}:`, {
      message: messagesError.message,
      code: messagesError.code,
      details: messagesError.details,
    });
    return <RoomLoadFallback message="We couldn't load the room messages right now. Please retry." />;
  }

  const initialMessages = (messages ?? []) as RoomMessage[];
  const startsAt = session.starts_at ?? '';
  const date = new Date(startsAt);
  const startTime = !startsAt || Number.isNaN(date.getTime())
    ? startsAt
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
      mentorName={mentorName}
      mentorAvatarUrl={mentorAvatarUrl}
      sessionTopic={session.topic ?? 'Mentorship session'}
      startTime={startTime}
      leaveHref={leaveHref}
      initialMessages={initialMessages}
      executionProvider={(process.env.CODE_RUNNER_PROVIDER ?? 'piston').toLowerCase()}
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
