import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { AdminMentorReview, type MentorReviewEntry } from '@/components/admin-mentor-review';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/service-role';

type Row = Record<string, unknown>;

function text(row: Row, key: string): string | null {
  const value = row[key];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function number(row: Row, key: string): number | null {
  const value = row[key];
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function stringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string' && Boolean(item.trim()));
  }
  if (typeof value === 'string') return value.split(',').map((item) => item.trim()).filter(Boolean);
  return [];
}

function availabilityList(value: unknown): string[] {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  if (!Array.isArray(value)) return [];
  return value.flatMap((slot) => {
    if (
      typeof slot !== 'object' ||
      slot === null ||
      !('day_of_week' in slot) ||
      !('slot_time' in slot) ||
      typeof slot.day_of_week !== 'number' ||
      !Number.isInteger(slot.day_of_week) ||
      slot.day_of_week < 0 ||
      slot.day_of_week > 6 ||
      typeof slot.slot_time !== 'string'
    ) {
      return [];
    }
    return [`${days[slot.day_of_week]} ${slot.slot_time}`];
  });
}

function educationText(row: Row): string | null {
  const value = row.education;
  if (typeof value === 'string') return value;
  if (value != null) return JSON.stringify(value);
  return null;
}

export default async function AdminPage() {
  const { userId, sessionClaims } = await auth();
  if (!userId || sessionClaims?.metadata?.role !== 'admin') redirect('/');

  let applications: MentorReviewEntry[] = [];
  let loadError: string | null = null;

  try {
    // Clerk authorization above is required before using this RLS-bypassing client.
    const supabase = createSupabaseServiceRoleClient();
    const { data: applicationRows, error: applicationError } = await supabase
      .from('mentor_applications')
      .select('user_id,status,full_name,availability,linkedin_url,github_url,portfolio_url,years_experience,education,work_email,why_mentor,submitted_at')
      .eq('status', 'pending');

    if (applicationError) throw new Error(`Could not load pending applications: ${applicationError.message}`);

    const rows = (applicationRows ?? []) as Row[];
    const userIds = rows
      .map((row) => text(row, 'user_id'))
      .filter((id): id is string => Boolean(id));

    if (userIds.length > 0) {
      const [mentorResult, profileResult] = await Promise.all([
        supabase
          .from('mentor_profiles')
          .select('user_id,full_name,headline,bio,company,job_title,skills,hourly_rate,timezone,languages')
          .in('user_id', userIds),
        supabase
          .from('profiles')
          .select('user_id,full_name,username')
          .in('user_id', userIds),
      ]);

      if (mentorResult.error) throw new Error(`Could not load mentor profiles: ${mentorResult.error.message}`);

      let profileRows = profileResult.data as Row[] | null;
      let profileError = profileResult.error;
      if (profileError?.message.toLowerCase().includes('username')) {
        const fallback = await supabase
          .from('profiles')
          .select('user_id,full_name')
          .in('user_id', userIds);
        profileRows = fallback.data as Row[] | null;
        profileError = fallback.error;
      }
      if (profileError) throw new Error(`Could not load mentor names: ${profileError.message}`);

      const profileById = new Map(
        (profileRows ?? [])
          .map((profile) => [text(profile, 'user_id'), profile] as const)
          .filter((entry): entry is readonly [string, Row] => Boolean(entry[0]))
      );
      const mentorById = new Map(
        ((mentorResult.data ?? []) as Row[])
          .map((mentor) => [text(mentor, 'user_id'), mentor] as const)
          .filter((entry): entry is readonly [string, Row] => Boolean(entry[0]))
      );

      applications = rows.flatMap((application): MentorReviewEntry[] => {
        const targetUser = text(application, 'user_id');
        if (!targetUser) return [];
        const submittedAt = text(application, 'submitted_at');
        const mentor = mentorById.get(targetUser);
        const profile = profileById.get(targetUser);

        return [{
          userId: targetUser,
          name: text(application, 'full_name') ?? (mentor ? text(mentor, 'full_name') : null) ?? (profile ? text(profile, 'full_name') : null) ?? (profile ? text(profile, 'username') : null) ?? 'Mentor',
          username: profile ? text(profile, 'username') : null,
          headline: mentor ? text(mentor, 'headline') : null,
          bio: mentor ? text(mentor, 'bio') : null,
          company: mentor ? text(mentor, 'company') : null,
          jobTitle: mentor ? text(mentor, 'job_title') : null,
          skills: mentor ? stringList(mentor.skills) : [],
          hourlyRate: mentor ? number(mentor, 'hourly_rate') : null,
          timezone: mentor ? text(mentor, 'timezone') : null,
          languages: mentor ? stringList(mentor.languages) : [],
          linkedinUrl: text(application, 'linkedin_url'),
          githubUrl: text(application, 'github_url'),
          portfolioUrl: text(application, 'portfolio_url'),
          yearsExperience: number(application, 'years_experience'),
          education: educationText(application),
          workEmail: text(application, 'work_email'),
          whyMentor: text(application, 'why_mentor'),
          availability: availabilityList(application.availability),
          submittedAt: submittedAt ?? '',
        }];
      });
    }
  } catch (error) {
    loadError = error instanceof Error ? error.message : 'Unexpected error loading the review queue.';
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="dashboard-shell flex-1">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <h1 className="font-display text-2xl font-semibold text-foreground">Admin review</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Review submitted mentor applications and record a decision.
          </p>
          <section className="mt-8 space-y-5">
            <h2 className="font-display text-xl font-semibold text-foreground">Pending mentor applications</h2>
            {loadError ? (
              <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                {loadError}
              </p>
            ) : (
              <AdminMentorReview applications={applications} />
            )}
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
