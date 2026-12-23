import 'server-only';

import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export interface SessionParticipantRow {
  id: string;
  mentor_id: string;
  student_id: string;
  status: string;
  starts_at?: string;
  duration_min?: number;
  topic?: string;
  notes?: string | null;
}

export function isSessionParticipant(
  session: Pick<SessionParticipantRow, 'mentor_id' | 'student_id'>,
  userId: string
): boolean {
  return session.mentor_id === userId || session.student_id === userId;
}

/**
 * Load a session by id with the service role, then enforce that the Clerk user
 * is either mentor_id or student_id. Avoids false "Room unavailable" when the
 * user JWT cannot satisfy sessions RLS even though the row assigns them.
 */
export async function getSessionForParticipant<
  T extends SessionParticipantRow = SessionParticipantRow,
>(
  sessionId: string,
  userId: string,
  columns = 'id,mentor_id,student_id,status'
): Promise<{ session: T | null; error: Error | null }> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from('sessions')
    .select(columns)
    .eq('id', sessionId)
    .maybeSingle();

  if (error) {
    return { session: null, error: new Error(error.message) };
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { session: null, error: null };
  }

  const session = data as unknown as T;
  if (!isSessionParticipant(session, userId)) {
    return { session: null, error: null };
  }

  return { session, error: null };
}
