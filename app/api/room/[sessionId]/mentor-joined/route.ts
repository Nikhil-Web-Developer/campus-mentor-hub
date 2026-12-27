import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getSessionForParticipant } from '@/lib/supabase/session-access';

const TIMEOUT_MS = 10_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Reason = 'created' | 'duplicate_unread_exists' | 'outside_time_window' | 'not_the_mentor' | 'session_not_accepted' | 'notifications_table_missing' | 'database_error';

function isNotificationStorageMissing(error: { code?: string; message?: string }) {
  return error.code === '42P01' || error.code === '42703' || error.code === 'PGRST204' || error.code === 'PGRST205' || /notifications.*(column|relation|schema cache)|column .*notifications/i.test(error.message ?? '');
}

function result(reason: Reason, sessionId: string | null, startsAt: string | null, endsAt: string | null, now: string, status = 200) {
  const created = reason === 'created';
  console.info('[mentor-joined]', { reason, sessionId, sessionStart: startsAt, sessionEnd: endsAt, currentTime: now });
  return NextResponse.json({ created, reason }, { status: created ? 201 : status });
}

export async function POST(_request: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  let sessionId: string | null = null;
  let startsAt: string | null = null;
  let endsAt: string | null = null;
  const now = new Date();
  try {
    const { userId } = await auth();
    const routeParams = await params;
    sessionId = routeParams.sessionId;
    if (!userId || !UUID_PATTERN.test(sessionId)) return result('not_the_mentor', sessionId, startsAt, endsAt, now.toISOString(), userId ? 400 : 401);
    const { session, error } = await getSessionForParticipant(sessionId, userId, 'id,mentor_id,student_id,status,starts_at,duration_min');
    if (error) {
      console.error('[mentor-joined] database_error', { sessionId, message: error.message });
      return result('database_error', sessionId, startsAt, endsAt, now.toISOString(), 500);
    }
    if (!session) return result('not_the_mentor', sessionId, startsAt, endsAt, now.toISOString(), 404);
    startsAt = session.starts_at ?? null;
    const startMs = typeof startsAt === 'string' ? Date.parse(startsAt) : NaN;
    const durationMin = typeof session.duration_min === 'number' ? session.duration_min : NaN;
    endsAt = Number.isFinite(startMs) && Number.isFinite(durationMin) ? new Date(startMs + durationMin * 60_000).toISOString() : null;
    if (session.mentor_id !== userId) return result('not_the_mentor', sessionId, startsAt, endsAt, now.toISOString(), 403);
    if (session.status !== 'accepted') return result('session_not_accepted', sessionId, startsAt, endsAt, now.toISOString(), 403);
    const skipWindow = process.env.NODE_ENV !== 'production' && process.env.NOTIFY_SKIP_TIME_WINDOW === 'true';
    if (!skipWindow) {
      if (!Number.isFinite(startMs) || !Number.isFinite(durationMin)) {
        console.error('[mentor-joined] database_error: session time window is missing or invalid', { sessionId, sessionStart: startsAt, sessionEnd: endsAt, currentTime: now.toISOString() });
        return result('database_error', sessionId, startsAt, endsAt, now.toISOString(), 500);
      }
      if (now.getTime() < startMs - 10 * 60_000 || now.getTime() > startMs + durationMin * 60_000 + 15 * 60_000) {
        return result('outside_time_window', sessionId, startsAt, endsAt, now.toISOString(), 403);
      }
    }
    const supabase = createSupabaseAdminClient();
    const { data: existing, error: existingError } = await supabase.from('notifications').select('id')
      .eq('user_id', session.student_id).eq('type', 'mentor_joined').eq('session_id', session.id)
      .is('read_at', null).limit(1).abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (existingError) {
      if (isNotificationStorageMissing(existingError)) {
        console.error('[mentor-joined] notifications_table_missing', { code: existingError.code, message: existingError.message });
        return result('notifications_table_missing', sessionId, startsAt, endsAt, now.toISOString(), 503);
      }
      throw existingError;
    }
    if (existing?.length) return result('duplicate_unread_exists', sessionId, startsAt, endsAt, now.toISOString());
    const { error: insertError } = await supabase.from('notifications').insert({
      user_id: session.student_id, type: 'mentor_joined', session_id: session.id,
      title: 'Your mentor has joined', body: 'Your session has started. You can join now.',
    }).abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (insertError?.code === '23505') return result('duplicate_unread_exists', sessionId, startsAt, endsAt, now.toISOString());
    if (insertError) {
      if (isNotificationStorageMissing(insertError)) {
        console.error('[mentor-joined] notifications_table_missing', { code: insertError.code, message: insertError.message });
        return result('notifications_table_missing', sessionId, startsAt, endsAt, now.toISOString(), 503);
      }
      throw insertError;
    }
    return result('created', sessionId, startsAt, endsAt, now.toISOString());
  } catch (error) {
    const value = error && typeof error === 'object' ? error as { code?: string; message?: string } : {};
    if (isNotificationStorageMissing(value)) {
      console.error('[mentor-joined] notifications_table_missing', { code: value.code, message: value.message });
      return result('notifications_table_missing', sessionId, startsAt, endsAt, now.toISOString(), 503);
    }
    console.error('[mentor-joined] database_error', { code: value.code, message: value.message ?? (error instanceof Error ? error.message : 'Unknown error') });
    return result('database_error', sessionId, startsAt, endsAt, now.toISOString(), /timeout|timed out|abort/i.test(value.message ?? '') ? 504 : 500);
  }
}
