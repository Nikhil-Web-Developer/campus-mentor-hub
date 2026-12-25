'use server';

import { auth } from '@clerk/nextjs/server';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/service-role';
import { sendMentorApplicationAdminNotification } from '@/lib/email/mentor-application-notification';
import {
  mentorApplicationSubmitSchema,
} from '@/lib/mentor-application-schema';

export async function submitMentorApplication(
  formData: FormData
): Promise<{ ok: boolean; message: string; errors?: string[] }> {
  const { userId, sessionClaims } = await auth();
  if (!userId || sessionClaims?.metadata?.role !== 'mentor') {
    return { ok: false, message: 'You must be signed in as a mentor to submit.' };
  }

  // Parse using FormData
  const rawValues = {
    full_name: formData.get('full_name'),
    headline: formData.get('headline'),
    bio: formData.get('bio'),
    company: formData.get('company'),
    job_title: formData.get('job_title'),
    skills: JSON.parse((formData.get('skills') as string) || '[]'),
    hourly_rate: formData.get('hourly_rate'),
    timezone: formData.get('timezone'),
    languages: JSON.parse((formData.get('languages') as string) || '[]'),
    linkedin_url: formData.get('linkedin_url'),
    github_url: formData.get('github_url'),
    portfolio_url: formData.get('portfolio_url'),
    years_experience: formData.get('years_experience'),
    education: formData.get('education'),
    work_email: formData.get('work_email'),
    why_mentor: formData.get('why_mentor'),
    availability: JSON.parse((formData.get('availability') as string) || '[]'),
  };

  const parsed = mentorApplicationSubmitSchema.safeParse(rawValues);
  if (!parsed.success) {
    return {
      ok: false,
      message: 'Validation failed.',
      errors: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    };
  }

  const values = parsed.data;
  const supabase = createSupabaseServiceRoleClient();

  try {
    const hourlyRate =
      values.hourly_rate == null || String(values.hourly_rate).trim() === ''
        ? null
        : Number(values.hourly_rate);

    const yearsExperience =
      values.years_experience == null || String(values.years_experience).trim() === ''
        ? null
        : Number(values.years_experience);

    // 1. Check existing profile status so approved mentors aren't overwritten
    const { data: existingProfile, error: existingProfileError } = await supabase
      .from('mentor_profiles')
      .select('user_id, status')
      .eq('user_id', userId)
      .maybeSingle();

    if (existingProfileError) {
      throw new Error(`Profile lookup failed: ${existingProfileError.message}`);
    }

    const nextProfileStatus =
      existingProfile?.status === 'approved' ? 'approved' : (existingProfile?.status ?? 'pending');

    const profileValues = {
      full_name: values.full_name,
      headline: values.headline || null,
      bio: values.bio || null,
      company: values.company || null,
      job_title: values.job_title || null,
      skills: values.skills,
      hourly_rate: hourlyRate,
      timezone: values.timezone || null,
      languages: values.languages,
      status: nextProfileStatus,
    };

    if (existingProfile) {
      const { error: profileUpdateError } = await supabase
        .from('mentor_profiles')
        .update(profileValues)
        .eq('user_id', userId);
      if (profileUpdateError) {
        throw new Error(`Profile update failed: ${profileUpdateError.message}`);
      }
    } else {
      const { error: profileInsertError } = await supabase
        .from('mentor_profiles')
        .insert({ user_id: userId, ...profileValues, status: 'pending' });
      if (profileInsertError) {
        throw new Error(`Profile update failed: ${profileInsertError.message}`);
      }
    }

    // 2. Check existing application status before updating
    const { data: existingApplication, error: existingAppError } = await supabase
      .from('mentor_applications')
      .select('user_id, status')
      .eq('user_id', userId)
      .maybeSingle();

    if (existingAppError) {
      throw new Error(`Application lookup failed: ${existingAppError.message}`);
    }

    const nextApplicationStatus =
      existingApplication?.status === 'approved'
        ? 'approved'
        : (existingApplication?.status ?? 'pending');

    const applicationValues = {
      full_name: values.full_name,
      linkedin_url: values.linkedin_url || null,
      github_url: values.github_url || null,
      portfolio_url: values.portfolio_url || null,
      years_experience: yearsExperience,
      education: values.education || null,
      work_email: values.work_email || null,
      why_mentor: values.why_mentor || null,
      availability: values.availability,
      status: nextApplicationStatus,
      submitted_at: new Date().toISOString(),
    };

    if (existingApplication) {
      const { error: appUpdateError } = await supabase
        .from('mentor_applications')
        .update(applicationValues)
        .eq('user_id', userId);
      if (appUpdateError) {
        throw new Error(`Application update failed: ${appUpdateError.message}`);
      }
    } else {
      const { error: applicationInsertError } = await supabase
        .from('mentor_applications')
        .insert({ user_id: userId, ...applicationValues, status: 'pending' });
      if (applicationInsertError) {
        throw new Error(`Application update failed: ${applicationInsertError.message}`);
      }
    }

    // Non-blocking notification
    void sendMentorApplicationAdminNotification({
      fullName: values.full_name,
      company: values.company,
      role: values.job_title,
      skills: values.skills,
      bio: values.bio,
      yearsExperience: Number(values.years_experience),
      availability: values.availability,
    }).catch(console.error);

    return { ok: true, message: 'Application submitted for review.' };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Unknown error' };
  }
}