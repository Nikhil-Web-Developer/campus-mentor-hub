'use server';

import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/service-role';
import {
  mentorApplicationDraftSchema,
} from '@/lib/mentor-application-schema';
import type {
  MentorApplicationFormValues,
  MentorAvailabilitySlot,
} from '@/lib/mentor-application-schema';

export type LoadMentorApplicationResult =
  | {
      ok: true;
      values: MentorApplicationFormValues;
      avatarUrl: string | null;
      status: string | null;
      submittedAt: string | null;
      rejectionReason: string | null;
    }
  | { ok: false; error: string };

export interface MentorApplicationActionResult {
  ok: boolean;
  message: string;
  errors?: string[];
}

export async function updateMentorBookingStatus(formData: FormData): Promise<void> {
  const { userId, sessionClaims } = await auth();
  if (!userId || sessionClaims?.metadata?.role !== 'mentor') {
    throw new Error('You are not authorized to update booking requests.');
  }

  const sessionId = formData.get('sessionId');
  const status = formData.get('status');
  if (typeof sessionId !== 'string' || !sessionId.trim() || (status !== 'accepted' && status !== 'declined')) {
    throw new Error('Invalid booking request update.');
  }

  const supabase = createSupabaseServiceRoleClient();
  const { data: booking, error: lookupError } = await supabase
    .from('sessions')
    .select('id,status')
    .eq('id', sessionId)
    .eq('mentor_id', userId)
    .maybeSingle();
  if (lookupError) throw new Error(`Could not verify booking ownership: ${lookupError.message}`);
  if (!booking) throw new Error('Booking request not found for this mentor.');
  if (booking.status !== 'pending') throw new Error('Only pending booking requests can be updated.');

  const { data: updated, error: updateError } = await supabase
    .from('sessions')
    .update({ status })
    .eq('id', sessionId)
    .eq('mentor_id', userId)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();
  if (updateError) throw new Error(`Could not update booking request: ${updateError.message}`);
  if (!updated) throw new Error('Booking request changed before your update could be saved. Refresh and try again.');

  revalidatePath('/dashboard/mentor');
}

async function getMentorUserId() {
  const { userId, sessionClaims } = await auth();
  if (!userId || sessionClaims?.metadata?.role !== 'mentor') {
    return { userId: null, error: 'You must be signed in as a mentor to manage this application.' };
  }
  return { userId, error: null };
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  return '';
}

function asStringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function parseListField(formData: FormData, name: string): unknown {
  const value = formData.get(name);
  if (typeof value !== 'string') return [];
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

function readText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

function readFormValues(formData: FormData) {
  return {
    headline: readText(formData, 'headline'),
    full_name: readText(formData, 'full_name'),
    bio: readText(formData, 'bio'),
    company: readText(formData, 'company'),
    job_title: readText(formData, 'job_title'),
    skills: parseListField(formData, 'skills'),
    hourly_rate: readText(formData, 'hourly_rate'),
    timezone: readText(formData, 'timezone'),
    languages: parseListField(formData, 'languages'),
    linkedin_url: readText(formData, 'linkedin_url'),
    github_url: readText(formData, 'github_url'),
    portfolio_url: readText(formData, 'portfolio_url'),
    years_experience: readText(formData, 'years_experience'),
    education: readText(formData, 'education'),
    work_email: readText(formData, 'work_email'),
    why_mentor: readText(formData, 'why_mentor'),
    availability: parseListField(formData, 'availability'),
  };
}

export async function getMentorApplicationData(): Promise<LoadMentorApplicationResult> {
  const { userId, error: authError } = await getMentorUserId();
  if (!userId) return { ok: false, error: authError ?? 'Not authorized.' };

  try {
    const supabase = createSupabaseServiceRoleClient();
    const [profileResult, applicationResult, availabilityResult, identityResult] = await Promise.all([
      supabase
        .from('mentor_profiles')
        .select('full_name,headline,bio,company,job_title,skills,hourly_rate,timezone,languages,status,rejection_reason')
        .eq('user_id', userId)
        .maybeSingle(),
      supabase
        .from('mentor_applications')
        .select('full_name,linkedin_url,github_url,portfolio_url,years_experience,education,work_email,why_mentor,availability,submitted_at')
        .eq('user_id', userId)
        .maybeSingle(),
      supabase
        .from('mentor_availability')
        .select('day_of_week,slot_time')
        .eq('mentor_id', userId)
        .eq('is_active', true),
      supabase
        .from('profiles')
        .select('full_name,avatar_url')
        .eq('user_id', userId)
        .maybeSingle(),
    ]);

    if (profileResult.error) throw new Error(`Could not load public application fields: ${profileResult.error.message}`);
    if (applicationResult.error) throw new Error(`Could not load private application fields: ${applicationResult.error.message}`);
    if (availabilityResult.error) throw new Error(`Could not load mentor availability: ${availabilityResult.error.message}`);
    if (identityResult.error) throw new Error(`Could not load the account name: ${identityResult.error.message}`);

    const profile = profileResult.data;
    const application = applicationResult.data;
    const availability = (availabilityResult.data ?? []).flatMap((slot) => {
      if (
        typeof slot.day_of_week !== 'number' ||
        typeof slot.slot_time !== 'string'
      ) {
        return [];
      }
      return [{ day_of_week: slot.day_of_week, slot_time: slot.slot_time }];
    });
    return {
      ok: true,
      values: {
        full_name:
          asString(profile?.full_name) ||
          asString(application?.full_name) ||
          asString(identityResult.data?.full_name),
        headline: asString(profile?.headline),
        bio: asString(profile?.bio),
        company: asString(profile?.company),
        job_title: asString(profile?.job_title),
        skills: asStringList(profile?.skills),
        hourly_rate: asString(profile?.hourly_rate),
        timezone: asString(profile?.timezone),
        languages: asStringList(profile?.languages),
        linkedin_url: asString(application?.linkedin_url),
        github_url: asString(application?.github_url),
        portfolio_url: asString(application?.portfolio_url),
        years_experience: asString(application?.years_experience),
        education: asString(application?.education),
        work_email: asString(application?.work_email),
        why_mentor: asString(application?.why_mentor),
        availability,
      },
      avatarUrl: asString(identityResult.data?.avatar_url) || null,
      status: asString(profile?.status) || null,
      submittedAt: asString(application?.submitted_at) || null,
      rejectionReason: asString(profile?.rejection_reason) || null,
    };
  } catch (loadError) {
    const message = loadError instanceof Error ? loadError.message : 'Unexpected error loading application.';
    return { ok: false, error: message };
  }
}

async function saveMentorAvailability(
  supabase: ReturnType<typeof createSupabaseServiceRoleClient>,
  userId: string,
  availability: MentorAvailabilitySlot[]
) {
  const { data: existingSlots, error: existingError } = await supabase
    .from('mentor_availability')
    .select('id,day_of_week,slot_time,is_active')
    .eq('mentor_id', userId);

  if (existingError) {
    throw new Error(`Could not load existing mentor availability: ${existingError.message}`);
  }

  const selected = new Set(
    availability.map((slot) => `${slot.day_of_week}:${slot.slot_time}`)
  );
  if (availability.length > 0) {
    const { error } = await supabase.from('mentor_availability').upsert(
      availability.map((slot) => ({
        mentor_id: userId,
        day_of_week: slot.day_of_week,
        slot_time: slot.slot_time,
        is_active: true,
      })),
      { onConflict: 'mentor_id,day_of_week,slot_time' }
    );
    if (error) throw new Error(`Could not save mentor availability: ${error.message}`);
  }

  const removedSlots = (existingSlots ?? []).filter(
    (slot) => slot.is_active && !selected.has(`${slot.day_of_week}:${slot.slot_time}`)
  );
  for (const slot of removedSlots) {
    const { error } = await supabase
      .from('mentor_availability')
      .update({ is_active: false })
      .eq('id', slot.id)
      .eq('mentor_id', userId);
    if (error) throw new Error(`Could not update mentor availability: ${error.message}`);
  }
}

function formErrors(error: { issues: Array<{ path: PropertyKey[]; message: string }> }): string[] {
  return error.issues.map((issue) => `${issue.path.join('.') || 'Application'}: ${issue.message}`);
}

export async function saveMentorApplication(
  formData: FormData
): Promise<MentorApplicationActionResult> {
  const { userId, error: authError } = await getMentorUserId();
  if (!userId) return { ok: false, message: authError ?? 'Not authorized.' };

  const rawValues = readFormValues(formData);
  const parsed = mentorApplicationDraftSchema.safeParse(rawValues);

  if (!parsed.success) {
    return {
      ok: false,
      message: 'Review the highlighted application values.',
      errors: formErrors(parsed.error),
    };
  }

  const values = parsed.data;
  const publicRow = {
    user_id: userId,
    full_name: values.full_name,
    headline: values.headline || null,
    bio: values.bio || null,
    company: values.company || null,
    job_title: values.job_title || null,
    skills: values.skills,
    hourly_rate: values.hourly_rate === '' ? null : Number(values.hourly_rate),
    timezone: values.timezone || null,
    languages: values.languages,
  };
  const privateRow = {
    user_id: userId,
    full_name: values.full_name,
    availability: values.availability,
    linkedin_url: values.linkedin_url || null,
    github_url: values.github_url || null,
    portfolio_url: values.portfolio_url || null,
    years_experience: values.years_experience === '' ? null : Number(values.years_experience),
    education: values.education || null,
    work_email: values.work_email || null,
    why_mentor: values.why_mentor || null,
    status: 'draft',
  };

  try {
    const adminSupabase = createSupabaseServiceRoleClient();
    const publicValues = {
      full_name: publicRow.full_name,
      headline: publicRow.headline,
      bio: publicRow.bio,
      company: publicRow.company,
      job_title: publicRow.job_title,
      skills: publicRow.skills,
      hourly_rate: publicRow.hourly_rate,
      timezone: publicRow.timezone,
      languages: publicRow.languages,
    };
    const { data: existingPublicRow, error: publicError } = await adminSupabase
      .from('mentor_profiles')
      .update(publicValues)
      .eq('user_id', userId)
      .select('user_id')
      .maybeSingle();
    if (publicError) throw new Error(`Could not save public application fields: ${publicError.message}`);
    if (!existingPublicRow) {
      const { error: insertPublicError } = await adminSupabase
        .from('mentor_profiles')
        // mentor_profiles only accepts review states; drafts must not write `draft` here.
        .insert({ ...publicRow, status: 'pending' });
      if (insertPublicError) throw new Error(`Could not save public application fields: ${insertPublicError.message}`);
    }

    const { data: existingPrivateRow, error: privateError } = await adminSupabase
      .from('mentor_applications')
      .update({
        full_name: privateRow.full_name,
        availability: privateRow.availability,
        linkedin_url: privateRow.linkedin_url,
        github_url: privateRow.github_url,
        portfolio_url: privateRow.portfolio_url,
        years_experience: privateRow.years_experience,
        education: privateRow.education,
        work_email: privateRow.work_email,
        why_mentor: privateRow.why_mentor,
      })
      .eq('user_id', userId)
      .select('user_id')
      .maybeSingle();
    if (privateError) {
      throw new Error(`Public fields were saved, but private application fields could not be saved: ${privateError.message}`);
    }
    if (!existingPrivateRow) {
      const { error: insertPrivateError } = await adminSupabase
        .from('mentor_applications')
        .insert(privateRow);
      if (insertPrivateError) {
        throw new Error(`Public fields were saved, but private application fields could not be saved: ${insertPrivateError.message}`);
      }
    }

    try {
      await saveMentorAvailability(adminSupabase, userId, values.availability);
    } catch (availabilityError) {
      throw new Error(
        availabilityError instanceof Error
          ? `Application fields were saved, but availability could not be saved: ${availabilityError.message}`
          : 'Application fields were saved, but availability could not be saved.'
      );
    }

    return { ok: true, message: 'Your changes were saved without submitting them for review.' };
  } catch (saveError) {
    const message = saveError instanceof Error ? saveError.message : 'Unexpected error saving application.';
    return { ok: false, message };
  }
}

