import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getSessionForParticipant } from '@/lib/supabase/session-access';

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const sessionId =
    typeof requestBody === 'object' && requestBody !== null && 'sessionId' in requestBody
      ? requestBody.sessionId
      : null;
  const checkPresence =
    typeof requestBody === 'object' && requestBody !== null && 'checkPresence' in requestBody &&
    requestBody.checkPresence === true;
  if (typeof sessionId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId)) {
    return NextResponse.json({ error: 'A valid session ID is required' }, { status: 400 });
  }

  const { session, error: sessionError } = await getSessionForParticipant(
    sessionId,
    userId,
    'id,mentor_id,student_id,status'
  );

  if (sessionError) {
    console.error('Could not verify LiveKit session access:', sessionError.message);
    return NextResponse.json({ error: 'Could not verify session access' }, { status: 500 });
  }

  if (!session || session.status !== 'accepted') {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  const liveKitUrl = process.env.LIVEKIT_URL;
  const liveKitApiKey = process.env.LIVEKIT_API_KEY;
  const liveKitApiSecret = process.env.LIVEKIT_API_SECRET;
  if (
    !liveKitUrl ||
    !/^wss?:\/\//i.test(liveKitUrl) ||
    !liveKitApiKey ||
    !liveKitApiSecret
  ) {
    console.error('LiveKit server configuration is missing or invalid.');
    return NextResponse.json({ error: 'Video service is not configured' }, { status: 503 });
  }

  const roomName = `session-${session.id}`;
  if (checkPresence) {
    if (userId === session.mentor_id) {
      return NextResponse.json({ mentorConnected: true });
    }
    try {
      const roomService = new RoomServiceClient(
        liveKitUrl.replace(/^ws/i, 'http'),
        liveKitApiKey,
        liveKitApiSecret
      );
      const participants = await roomService.listParticipants(roomName);
      return NextResponse.json({ mentorConnected: participants.some((participant) => participant.identity === session.mentor_id) });
    } catch (error) {
      console.error('Could not check LiveKit mentor presence:', error instanceof Error ? error.message : 'Unknown LiveKit error.');
      return NextResponse.json({ mentorConnected: false });
    }
  }

  const supabase = createSupabaseAdminClient();
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('user_id', userId)
    .maybeSingle();

  if (profileError) {
    console.error(`Could not load LiveKit participant name: ${profileError.message}`);
    return NextResponse.json({ error: 'Could not prepare video access' }, { status: 500 });
  }

  const accessToken = new AccessToken(liveKitApiKey, liveKitApiSecret, {
    identity: userId,
    name: profile?.full_name?.trim() || userId,
    ttl: '2h',
  });
  accessToken.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  return NextResponse.json({
    token: await accessToken.toJwt(),
    serverUrl: liveKitUrl,
  });
}
