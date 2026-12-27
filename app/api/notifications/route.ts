import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

function errorInfo(error: unknown): { code?: string; message: string } {
  if (error && typeof error === 'object') {
    const value = error as { code?: unknown; message?: unknown };
    return {
      ...(typeof value.code === 'string' ? { code: value.code } : {}),
      message: typeof value.message === 'string' ? value.message : 'Unknown server error',
    };
  }
  return { message: error instanceof Error ? error.message : 'Unknown server error' };
}

function notificationFailure(operation: 'load' | 'mark read', error: unknown) {
  const detail = errorInfo(error);
  const tableUnavailable = detail.code === '42P01' || detail.code === '42703' || detail.code === 'PGRST204' || detail.code === 'PGRST205' || /notifications.*(column|relation|schema cache)|column .*notifications/i.test(detail.message);
  console.error(`Notification ${operation} failed:`, { code: detail.code, message: detail.message });
  if (tableUnavailable) {
    return NextResponse.json({
      error: 'Notification storage is unavailable. Apply supabase/migrations/20261228_notifications.sql and reload the Supabase schema.',
      code: 'NOTIFICATIONS_TABLE_UNAVAILABLE',
      reason: 'notifications_table_missing',
    }, { status: 503 });
  }
  return NextResponse.json({
    error: operation === 'load' ? 'Could not load notifications. Please retry.' : 'Could not mark notifications as read. Please retry.',
    code: detail.code ?? (operation === 'load' ? 'NOTIFICATIONS_LOAD_FAILED' : 'NOTIFICATIONS_MARK_READ_FAILED'),
  }, { status: 500 });
}

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const supabase = createSupabaseAdminClient();
    const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    const { data, error } = await supabase.from('notifications')
      .select('id,user_id,type,session_id,title,body,created_at,read_at').eq('user_id', userId).is('read_at', null)
      .gte('created_at', since)
      .order('created_at', { ascending: false }).limit(20).abortSignal(AbortSignal.timeout(10_000));
    if (error) throw error;
    const { count, error: countError } = await supabase.from('notifications').select('id', { count: 'exact', head: true })
      .eq('user_id', userId).is('read_at', null).gte('created_at', since).abortSignal(AbortSignal.timeout(10_000));
    if (countError) throw countError;
    return NextResponse.json({ notifications: data ?? [], unreadCount: count ?? 0 });
  } catch (error) {
    return notificationFailure('load', error);
  }
}

export async function POST(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body: unknown = await request.json();
    const ids = typeof body === 'object' && body !== null && 'ids' in body ? body.ids : null;
    const sessionId = typeof body === 'object' && body !== null && 'sessionId' in body ? body.sessionId : null;
    if ((!Array.isArray(ids) || !ids.every((id) => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id))) &&
      !(typeof sessionId === 'string' && /^[0-9a-f-]{36}$/i.test(sessionId))) return NextResponse.json({ error: 'Valid notification ids or sessionId are required' }, { status: 400 });
    const supabase = createSupabaseAdminClient();
    const now = new Date().toISOString();
    if (Array.isArray(ids) && ids.length) {
      const { error } = await supabase.from('notifications').update({ read_at: now }).eq('user_id', userId)
        .is('read_at', null).in('id', ids).abortSignal(AbortSignal.timeout(10_000));
      if (error) throw error;
    }
    if (typeof sessionId === 'string') {
      const { data: session, error: sessionError } = await supabase.from('sessions').select('id,student_id')
        .eq('id', sessionId).abortSignal(AbortSignal.timeout(10_000)).maybeSingle();
      if (sessionError) throw sessionError;
      if (!session || session.student_id !== userId) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      const { error } = await supabase.from('notifications').update({ read_at: now }).eq('user_id', userId)
        .eq('type', 'mentor_joined').eq('session_id', sessionId).is('read_at', null)
        .abortSignal(AbortSignal.timeout(10_000));
      if (error) throw error;
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    return notificationFailure('mark read', error);
  }
}
