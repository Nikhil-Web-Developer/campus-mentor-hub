import 'server-only';

import { auth } from '@clerk/nextjs/server';
import { createSupabaseAdminClient } from './admin';

interface EnsureProfileOptions {
  userId: string;
  role: 'student' | 'mentor';
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
  primaryEmail: string | null;
  avatarUrl: string;
}

export function resolveFullName({
  fullName,
  firstName,
  lastName,
  primaryEmail,
}: Pick<EnsureProfileOptions, 'fullName' | 'firstName' | 'lastName' | 'primaryEmail'>) {
  const clerkName = fullName?.trim();
  if (clerkName) return clerkName;

  const combinedName = [firstName, lastName].filter(Boolean).join(' ').trim();
  if (combinedName) return combinedName;

  return primaryEmail?.split('@')[0]?.trim() || null;
}

async function syncFullName(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  userId: string,
  fullName: string | null
) {
  if (!fullName) return;

  const { data: updatedRows, error } = await supabase
    .from('profiles')
    .update({ full_name: fullName })
    .eq('user_id', userId)
    .select('user_id');

  if (error) {
    console.error(`Could not sync the profile name: ${error.message}`);
    throw new Error(`Could not sync the profile name: ${error.message}`);
  }
  if (updatedRows.length > 0) return;
  console.error('Could not sync the profile name: Supabase updated 0 rows.');

  const { data, error: checkError } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('user_id', userId)
    .maybeSingle();

  if (checkError) {
    throw new Error(`Could not verify the profile name: ${checkError.message}`);
  }
  if (!data || data.full_name !== fullName) {
    throw new Error('Could not sync the profile name.');
  }
}

async function ensureProfile(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  userId: string,
  role: 'student' | 'mentor',
  fullName: string | null,
  avatarUrl: string
) {
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id, full_name')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not check the profiles row: ${error.message}`);
  }
  if (data) {
    if (data.full_name !== fullName) {
      await syncFullName(supabase, userId, fullName);
    }
    return;
  }

  const { error: insertError } = await supabase.from('profiles').insert({
    user_id: userId,
    role,
    full_name: fullName,
    avatar_url: avatarUrl,
  });
  if (!insertError) return;

  if (insertError.code === '23505') {
    const { data: existingRow, error: checkError } = await supabase
      .from('profiles')
      .select('user_id, full_name')
      .eq('user_id', userId)
      .maybeSingle();

    if (!checkError && existingRow) {
      await syncFullName(supabase, userId, fullName);
      return;
    }
  }

  throw new Error(`Could not create the profiles row: ${insertError.message}`);
}

async function ensureMentorProfile(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  userId: string
) {
  const { data, error } = await supabase
    .from('mentor_profiles')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not check the mentor_profiles row: ${error.message}`);
  }
  if (data) return;

  const { error: insertError } = await supabase
    .from('mentor_profiles')
    .insert({ user_id: userId, status: 'pending' });
  if (!insertError) return;

  if (insertError.code === '23505') {
    const { data: existingRow, error: checkError } = await supabase
      .from('mentor_profiles')
      .select('user_id')
      .eq('user_id', userId)
      .maybeSingle();

    if (!checkError && existingRow) return;
  }

  throw new Error(`Could not create the mentor_profiles row: ${insertError.message}`);
}

export async function ensureUserProfile({
  userId,
  role,
  fullName,
  firstName,
  lastName,
  primaryEmail,
  avatarUrl,
}: EnsureProfileOptions) {
  const { userId: authenticatedUserId } = await auth();
  if (!authenticatedUserId || authenticatedUserId !== userId) {
    throw new Error('Not authorized to sync this profile.');
  }

  const supabase = createSupabaseAdminClient();
  const resolvedFullName = resolveFullName({ fullName, firstName, lastName, primaryEmail });
  await ensureProfile(supabase, userId, role, resolvedFullName, avatarUrl);

  if (role === 'mentor') {
    await ensureMentorProfile(supabase, userId);
  }
}
