import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function getAuthorizedSession(sessionId: string) {
  const { userId, getToken } = await auth();
  if (!userId) {
    return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }

  const token = await getToken();
  if (!token) {
    return {
      response: NextResponse.json({ error: 'A valid Clerk session token is required' }, { status: 401 }),
    };
  }

  const supabase = createSupabaseServerClient(getToken);
  const { data: session, error } = await supabase
    .from('sessions')
    .select('id,mentor_id,student_id,status')
    .eq('id', sessionId)
    .maybeSingle();

  if (error) {
    console.error(`Could not verify room session access: ${error.message}`);
    return {
      response: NextResponse.json({ error: 'Could not verify session access' }, { status: 500 }),
    };
  }

  if (
    !session ||
    session.status !== 'accepted' ||
    (session.mentor_id !== userId && session.student_id !== userId)
  ) {
    return { response: NextResponse.json({ error: 'Not found' }, { status: 404 }) };
  }

  return { userId, supabase };
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await params;
  const access = await getAuthorizedSession(sessionId);
  if ('response' in access) return access.response;

  const { data, error } = await access.supabase
    .from('messages')
    .select('id,session_id,sender_id,body,created_at')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ messages: data ?? [] });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await params;
  const access = await getAuthorizedSession(sessionId);
  if ('response' in access) return access.response;

  let requestBody: unknown;
  try {
    requestBody = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const body =
    typeof requestBody === 'object' && requestBody !== null && 'body' in requestBody
      ? requestBody.body
      : null;
  const messageId =
    typeof requestBody === 'object' && requestBody !== null && 'id' in requestBody
      ? requestBody.id
      : undefined;
  const trimmed = typeof body === 'string' ? body.trim() : '';
  if (messageId !== undefined && (typeof messageId !== 'string' || !UUID_PATTERN.test(messageId))) {
    return NextResponse.json({ error: 'A valid message ID is required' }, { status: 400 });
  }
  if (!trimmed || trimmed.length > 2000) {
    return NextResponse.json({ error: 'Message must be between 1 and 2000 characters' }, { status: 400 });
  }

  const { data, error } = await access.supabase
    .from('messages')
    .insert({
      ...(typeof messageId === 'string' ? { id: messageId } : {}),
      session_id: sessionId,
      sender_id: access.userId,
      body: trimmed,
    })
    .select('id,session_id,sender_id,body,created_at')
    .single();

  if (error || !data) {
    return NextResponse.json({ error: error?.message ?? 'Insert failed' }, { status: 500 });
  }

  return NextResponse.json({ message: data });
}
