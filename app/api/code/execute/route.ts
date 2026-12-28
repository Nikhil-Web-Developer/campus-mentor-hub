import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { isSessionParticipant } from '@/lib/supabase/session-access';

const LANGUAGES = new Set(['JavaScript', 'TypeScript', 'Python', 'SQL']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const rate = new Map<string, number[]>();

export async function POST(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const input: unknown = await request.json();
    if (!input || typeof input !== 'object' || Array.isArray(input)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
    const body = input as Record<string, unknown>;
    if (typeof body.sessionId !== 'string' || !UUID.test(body.sessionId)) return NextResponse.json({ error: 'Invalid session.' }, { status: 400 });
    const now = Date.now();
    const recent = (rate.get(userId) ?? []).filter((time) => now - time < 60_000);
    if (recent.length >= 20) return NextResponse.json({ error: 'Please wait before sharing another run.' }, { status: 429 });
    recent.push(now); rate.set(userId, recent);
    const supabase = createSupabaseAdminClient();
    const { data: session, error: sessionError } = await supabase.from('sessions').select('id,mentor_id,student_id,status').eq('id', body.sessionId).abortSignal(AbortSignal.timeout(10_000)).maybeSingle();
    if (sessionError) return NextResponse.json({ error: 'Could not verify room access.' }, { status: 500 });
    if (!session || !['accepted', 'confirmed'].includes(session.status) || !isSessionParticipant(session, userId)) return NextResponse.json({ error: 'Room access denied.' }, { status: 403 });

    if (body.lastRun === null) {
      const { error } = await supabase.from('room_workspaces').upsert({ session_id: body.sessionId, last_run: null, updated_at: new Date().toISOString() }, { onConflict: 'session_id' });
      if (error) return NextResponse.json({ error: 'Could not clear shared output.' }, { status: 500 });
      return NextResponse.json({ last_run: null });
    }
    if (typeof body.language !== 'string' || !LANGUAGES.has(body.language) || typeof body.fileName !== 'string' || !body.fileName || body.fileName.length > 120 || typeof body.source !== 'string' || new TextEncoder().encode(body.source).length > 102_400 || typeof body.stdout !== 'string' || typeof body.stderr !== 'string') return NextResponse.json({ error: 'Run data is invalid or too large.' }, { status: 400 });
    const combined = [body.stdout, body.stderr].filter(Boolean).join('\n');
    const bytes = new TextEncoder().encode(combined);
    const truncated = bytes.length > 102_400;
    const output = new TextDecoder().decode(bytes.slice(0, 102_400));
    const lines = (output || 'Executed with no output.').split('\n');
    if (truncated) lines.push('(output truncated)');
    const lastRun = { runId: crypto.randomUUID(), fileName: body.fileName, language: body.language, lines, ran_by: userId, ran_at: new Date().toISOString() };
    const { error } = await supabase.from('room_workspaces').upsert({ session_id: body.sessionId, last_run: lastRun, updated_at: new Date().toISOString() }, { onConflict: 'session_id' });
    if (error) return NextResponse.json({ error: 'Could not share output.' }, { status: 500 });
    return NextResponse.json({ last_run: lastRun });
  } catch (error) {
    console.error('[code-execute] Could not save browser output:', error instanceof Error ? error.message : 'Unknown error');
    return NextResponse.json({ error: 'Could not share output.' }, { status: 500 });
  }
}
