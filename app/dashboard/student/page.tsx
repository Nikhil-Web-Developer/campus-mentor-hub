import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { StudentDashboardContent } from '@/components/student-dashboard-content';
import { getApprovedMentors } from '@/lib/supabase/mentors';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/service-role';
import type { MentorshipSession } from '@/lib/types';

type Row = Record<string, unknown>;

function text(row: Row, key: string): string {
  return typeof row[key] === 'string' ? row[key] as string : '';
}

function mapSession(row: Row, mentorName: string): MentorshipSession {
  const start = new Date(text(row, 'starts_at'));
  const status = text(row, 'status');
  return {
    id: text(row, 'id'),
    mentorId: text(row, 'mentor_id'),
    studentId: text(row, 'student_id'),
    mentorName,
    studentName: '',
    topic: text(row, 'topic'),
    date: Number.isNaN(start.getTime()) ? 'Date unavailable' : start.toLocaleDateString(),
    time: Number.isNaN(start.getTime()) ? '' : start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
    durationMinutes: typeof row.duration_min === 'number' ? row.duration_min : 0,
    status: status === 'accepted' ? (start.getTime() > Date.now() ? 'upcoming' : 'accepted') : status === 'completed' ? 'completed' : status === 'pending' ? 'requested' : 'cancelled',
  };
}

export default async function StudentDashboardPage() {
  const { userId, sessionClaims } = await auth();
  if (!userId || sessionClaims?.metadata?.role !== 'student') redirect('/');

  const [{ mentors, error: mentorError }, sessionsResult] = await Promise.all([
    getApprovedMentors(),
    (async () => {
      try {
        const supabase = createSupabaseServiceRoleClient();
        const { data, error } = await supabase.from('sessions')
          .select('id,mentor_id,student_id,starts_at,status,duration_min,topic,notes')
          .eq('student_id', userId)
          .order('starts_at', { ascending: true });
        if (error) throw new Error(error.message);
        const rows = (data ?? []) as Row[];
        const mentorIds = [...new Set(rows.map((row) => text(row, 'mentor_id')).filter(Boolean))];
        const { data: profiles, error: profileError } = mentorIds.length
          ? await supabase.from('profiles').select('user_id,full_name').in('user_id', mentorIds)
          : { data: [], error: null };
        if (profileError) throw new Error(profileError.message);
        const names = new Map(((profiles ?? []) as Row[]).map((row) => [text(row, 'user_id'), text(row, 'full_name') || 'Mentor']));
        return { sessions: rows.map((row) => mapSession(row, names.get(text(row, 'mentor_id')) || 'Mentor')), error: null as string | null };
      } catch (loadError) {
        return { sessions: [] as MentorshipSession[], error: loadError instanceof Error ? loadError.message : 'Unexpected error loading sessions.' };
      }
    })(),
  ]);

  return <StudentDashboardContent mentors={mentors} mentorError={mentorError} sessions={sessionsResult.sessions} sessionError={sessionsResult.error} />;
}
