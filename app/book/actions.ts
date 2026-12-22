'use server';

import { auth } from '@clerk/nextjs/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface CreateBookingInput {
  mentorId: string;
  scheduledAt: string;
  durationMinutes: number;
  topic: string;
  notes: string;
}

export type CreateBookingResult =
  | { ok: true; sessionId: string }
  | { ok: false; error: string };

const BOOKING_TOPICS = new Set([
  'Interview preparation',
  'Resume / CV review',
  'Career planning',
  'Code review',
  'Portfolio review',
  'Other',
]);

export async function createBooking(input: CreateBookingInput): Promise<CreateBookingResult> {
  const { userId, sessionClaims, getToken } = await auth();
  if (!userId || sessionClaims?.metadata?.role !== 'student') {
    return { ok: false, error: 'Sign in with a student account to request a session.' };
  }

  if (
    !input ||
    typeof input.mentorId !== 'string' ||
    !input.mentorId.trim() ||
    typeof input.scheduledAt !== 'string' ||
    !Number.isFinite(Date.parse(input.scheduledAt)) ||
    Date.parse(input.scheduledAt) <= Date.now() ||
    ![30, 60].includes(input.durationMinutes) ||
    !BOOKING_TOPICS.has(input.topic) ||
    typeof input.notes !== 'string' ||
    input.notes.length > 2000
  ) {
    return { ok: false, error: 'Review the booking details and try again.' };
  }

  const token = await getToken();
  if (!token) {
    return { ok: false, error: 'Your Clerk session token is unavailable. Please sign in again.' };
  }

  try {
    const supabase = createSupabaseServerClient(getToken);
    const { data: mentor, error: mentorError } = await supabase
      .from('mentor_profiles')
      .select('user_id')
      .eq('user_id', input.mentorId)
      .eq('status', 'approved')
      .maybeSingle();

    if (mentorError) {
      throw new Error(`Could not verify the selected mentor: ${mentorError.message}`);
    }
    if (!mentor) {
      return { ok: false, error: 'This mentor is not currently accepting session requests.' };
    }

    const { data: session, error: sessionError } = await supabase
      .from('sessions')
      .insert({
        mentor_id: mentor.user_id,
        student_id: userId,
        starts_at: new Date(input.scheduledAt).toISOString(),
        status: 'pending',
        duration_min: input.durationMinutes,
        topic: input.topic,
        notes: input.notes.trim() || null,
      })
      .select('id')
      .single();

    if (sessionError || !session) {
      throw new Error(`Could not create the session: ${sessionError?.message ?? 'No row returned.'}`);
    }

    return { ok: true, sessionId: session.id };
  } catch (error) {
    console.error(
      'Could not persist the booking request:',
      error instanceof Error ? error.message : error
    );
    return { ok: false, error: 'The booking could not be saved. Please try again.' };
  }
}
