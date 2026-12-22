import 'server-only';

import { createSupabaseServerClient } from './server';
import type { Mentor } from '@/lib/types';

type Row = Record<string, unknown>;

export interface ApprovedMentorsResult {
  mentors: Mentor[];
  error: string | null;
}

export interface ApprovedMentorResult {
  mentor: Mentor | null;
  error: string | null;
}

function firstString(row: Row, keys: string[]): string | null {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

function firstNumber(row: Row, keys: string[]): number | null {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) {
      return Number(value);
    }
  }
  return null;
}

function stringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string' && Boolean(item.trim()));
  }
  if (typeof value === 'string') {
    return value.split(',').map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

function mapMentor(mentorProfile: Row, profile: Row | undefined): Mentor | null {
  const id = firstString(mentorProfile, ['user_id']);
  if (!id) return null;

  const username = profile ? firstString(profile, ['username']) : null;
  const name =
    firstString(mentorProfile, ['full_name']) ??
    (profile ? firstString(profile, ['full_name']) ?? username : null);
  const rawEducation = mentorProfile.education;
  const education = Array.isArray(rawEducation)
    ? rawEducation.flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const entry = item as Row;
        const degree = firstString(entry, ['degree', 'qualification']);
        const school = firstString(entry, ['school', 'institution', 'university']);
        if (!degree || !school) return [];
        return [{ degree, school, year: firstString(entry, ['year', 'graduation_year']) ?? '' }];
      })
    : [];

  return {
    id,
    name: name ?? 'Mentor',
    username: username ?? undefined,
    title: firstString(mentorProfile, ['title', 'job_title', 'position']),
    company: firstString(mentorProfile, ['company', 'company_name', 'employer']),
    avatarUrl: profile ? firstString(profile, ['avatar_url']) ?? '' : '',
    headline: firstString(mentorProfile, ['headline']),
    bio: firstString(mentorProfile, ['bio', 'about']),
    skills: stringList(mentorProfile.skills ?? mentorProfile.expertise),
    experienceYears: firstNumber(mentorProfile, ['experience_years', 'years_experience']),
    education,
    rating: firstNumber(mentorProfile, ['rating', 'average_rating']),
    reviewsCount: firstNumber(mentorProfile, ['reviews_count', 'review_count']),
    sessionsCompleted: firstNumber(mentorProfile, ['sessions_completed', 'completed_sessions']),
    hourlyRate: firstNumber(mentorProfile, ['hourly_rate', 'rate_per_hour']),
    timezone: firstString(mentorProfile, ['timezone', 'time_zone']),
    languages: stringList(mentorProfile.languages),
    isFeatured: mentorProfile.is_featured === true || mentorProfile.featured === true,
  };
}

export async function getApprovedMentors(): Promise<ApprovedMentorsResult> {
  try {
    const supabase = createSupabaseServerClient();
    const { data: mentorRows, error: mentorError } = await supabase
      .from('mentor_profiles')
      .select('user_id,full_name,headline,bio,company,job_title,skills,hourly_rate,timezone,languages')
      .eq('status', 'approved');

    if (mentorError) {
      return { mentors: [], error: `Could not load approved mentors: ${mentorError.message}` };
    }

    const rows = (mentorRows ?? []) as Row[];
    const userIds = rows
      .map((row) => firstString(row, ['user_id']))
      .filter((userId): userId is string => Boolean(userId));

    if (userIds.length === 0) return { mentors: [], error: null };

    const profileResult = await supabase
      .from('profiles')
      .select('user_id,full_name,avatar_url,username')
      .in('user_id', userIds);
    let profileRows: Row[] | null = (profileResult.data ?? []) as Row[];
    let profileError = profileResult.error;

    if (profileError?.message.toLowerCase().includes('username')) {
      const profileFallback = await supabase
        .from('profiles')
        .select('user_id,full_name,avatar_url')
        .in('user_id', userIds);
      profileRows = (profileFallback.data ?? []) as Row[];
      profileError = profileFallback.error;
    }

    if (profileError) {
      return { mentors: [], error: `Could not load mentor profiles: ${profileError.message}` };
    }

    const profilesByUserId = new Map(
      ((profileRows ?? []) as Row[])
        .map((profile) => [firstString(profile, ['user_id']), profile] as const)
        .filter((entry): entry is readonly [string, Row] => Boolean(entry[0]))
    );
    const mentors = rows
      .map((row) => mapMentor(row, profilesByUserId.get(firstString(row, ['user_id']) ?? '')))
      .filter((mentor): mentor is Mentor => mentor !== null);

    return { mentors, error: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected Supabase error.';
    return { mentors: [], error: `Could not load mentors: ${message}` };
  }
}

export async function getApprovedMentorById(userId: string): Promise<ApprovedMentorResult> {
  const { mentors, error } = await getApprovedMentors();
  if (error) return { mentor: null, error };
  return { mentor: mentors.find((mentor) => mentor.id === userId) ?? null, error: null };
}
