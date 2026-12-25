import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getSessionForParticipant, isSessionParticipant } from '@/lib/supabase/session-access';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isTimeout(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { name?: unknown; message?: unknown };
  return candidate.name === 'AbortError' || candidate.name === 'TimeoutError' ||
    (typeof candidate.message === 'string' && /timed? ?out|timeout|aborted/i.test(candidate.message));
}

function dbFailure(operation: string, error: unknown) {
  const detail = error instanceof Error
    ? error.message
    : typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
      ? error.message
      : 'Unknown database error.';
  const timedOut = isTimeout(error);
  console.error(`${operation} failed${timedOut ? ' (timeout)' : ''}:`, detail);
  return NextResponse.json(
    { error: timedOut ? `${operation} timed out. Please retry.` : `${operation} failed: ${detail}` },
    { status: timedOut ? 504 : 500 }
  );
}

async function getAuthorizedSession(sessionId: string) {
  const { userId } = await auth();
  if (!userId) {
    return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }

  const { session, error } = await getSessionForParticipant(
    sessionId,
    userId,
    'id,mentor_id,student_id,status'
  );

  if (error) {
    console.error(`Could not verify room session access: ${error.message}`);
    return {
      response: NextResponse.json({ error: 'Could not verify session access' }, { status: 500 }),
    };
  }

  if (!session || session.status !== 'accepted') {
    return { response: NextResponse.json({ error: 'Not found' }, { status: 404 }) };
  }

  return { userId, supabase: createSupabaseAdminClient() };
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    const access = await getAuthorizedSession(sessionId);
    if ('response' in access) return access.response;

    const { data, error } = await access.supabase
      .from('messages')
      .select('id,session_id,sender_id,body,created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true })
      .abortSignal(AbortSignal.timeout(10_000));

    if (error) {
      console.error('Could not load room messages:', error.message);
      return NextResponse.json({ error: `Could not load messages: ${error.message}` }, { status: 500 });
    }
    return NextResponse.json({ messages: data ?? [] });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected server error.';
    console.error('Unexpected room-message GET failure:', message);
    return NextResponse.json({ error: `Could not load messages: ${message}` }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!UUID_PATTERN.test(sessionId)) return NextResponse.json({ error: 'A valid session ID is required' }, { status: 400 });

    const supabase = createSupabaseAdminClient();
    const { data: session, error: sessionError } = await supabase
      .from('sessions')
      .select('id,mentor_id,student_id,status')
      .eq('id', sessionId)
      .abortSignal(AbortSignal.timeout(10_000))
      .maybeSingle();
    if (sessionError) {
      return dbFailure('Session access check', sessionError);
    }
    if (!session || !isSessionParticipant(session, userId) || session.status !== 'accepted') {
      return NextResponse.json({ error: 'This accepted session was not found for the signed-in user.' }, { status: 404 });
    }

    let requestBody: unknown;
    try {
      requestBody = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const body = typeof requestBody === 'object' && requestBody !== null && 'body' in requestBody
      ? requestBody.body
      : null;
    const messageId = typeof requestBody === 'object' && requestBody !== null && 'id' in requestBody
      ? requestBody.id
      : undefined;
    const trimmed = typeof body === 'string' ? body.trim() : '';
    if (messageId !== undefined && (typeof messageId !== 'string' || !UUID_PATTERN.test(messageId))) {
      return NextResponse.json({ error: 'A valid message ID is required' }, { status: 400 });
    }
    if (!trimmed || trimmed.length > 2000) {
      return NextResponse.json({ error: 'Message must be between 1 and 2000 characters' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('messages')
      .insert({
        ...(typeof messageId === 'string' ? { id: messageId } : {}),
        session_id: sessionId,
        sender_id: userId,
        body: trimmed,
      })
      .select('id,session_id,sender_id,body,created_at')
      .abortSignal(AbortSignal.timeout(10_000))
      .single();

    if (error || !data) {
      return dbFailure('Message insert', error ?? new Error('No message row was returned.'));
    }

    return NextResponse.json({ message: data }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected server error.';
    console.error('Unexpected room-message POST failure:', message);
    return NextResponse.json(
      { error: isTimeout(error) ? 'Message request timed out. Please retry.' : `Could not send message: ${message}` },
      { status: isTimeout(error) ? 504 : 500 }
    );
  }
}
