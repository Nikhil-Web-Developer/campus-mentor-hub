'use server';

import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const reviewSchema = z.object({
  targetUser: z.string().trim().min(1),
  status: z.enum(['approved', 'rejected']),
  reason: z.string().trim().max(2000),
}).superRefine((value, context) => {
  if (value.status === 'rejected' && value.reason.length === 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['reason'],
      message: 'A rejection reason is required.',
    });
  }
});

export interface AdminReviewActionResult {
  ok: boolean;
  message: string;
}

export async function adminSetMentorStatus(
  targetUser: string,
  status: 'approved' | 'rejected',
  reason: string
): Promise<AdminReviewActionResult> {
  const { userId, sessionClaims } = await auth();
  if (!userId || sessionClaims?.metadata?.role !== 'admin') {
    return { ok: false, message: 'You are not authorized to review mentor applications.' };
  }

  const parsed = reviewSchema.safeParse({ targetUser, status, reason });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues.map((issue) => issue.message).join(' ') };
  }

  try {
    const supabase = createSupabaseServerClient();
    const [applicationResult, mentorResult] = await Promise.all([
      supabase
        .from('mentor_applications')
        .select('submitted_at')
        .eq('user_id', parsed.data.targetUser)
        .maybeSingle(),
      supabase
        .from('mentor_profiles')
        .select('status')
        .eq('user_id', parsed.data.targetUser)
        .maybeSingle(),
    ]);
    if (applicationResult.error) {
      return { ok: false, message: `Could not verify submission: ${applicationResult.error.message}` };
    }
    if (mentorResult.error) {
      return { ok: false, message: `Could not verify mentor status: ${mentorResult.error.message}` };
    }
    if (!applicationResult.data?.submitted_at || mentorResult.data?.status !== 'pending') {
      return { ok: false, message: 'Only submitted applications with pending status can be reviewed.' };
    }

    const { error } = await supabase.rpc('admin_set_mentor_status', {
      target_user: parsed.data.targetUser,
      new_status: parsed.data.status,
      reason: parsed.data.status === 'rejected' ? parsed.data.reason : null,
    });
    if (error) {
      return { ok: false, message: `Could not update application status: ${error.message}` };
    }

    revalidatePath('/admin');
    revalidatePath('/dashboard/mentor');
    revalidatePath('/dashboard/student');
    revalidatePath('/mentors');
    revalidatePath('/');
    return {
      ok: true,
      message: parsed.data.status === 'approved' ? 'Mentor application approved.' : 'Mentor application rejected.',
    };
  } catch (reviewError) {
    const message = reviewError instanceof Error ? reviewError.message : 'Unexpected review error.';
    return { ok: false, message: `Could not update application status: ${message}` };
  }
}
