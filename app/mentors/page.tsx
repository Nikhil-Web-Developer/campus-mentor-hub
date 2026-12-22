import { MentorDirectory } from '@/components/mentor-directory';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { getApprovedMentors } from '@/lib/supabase/mentors';

export default async function MentorsPage() {
  const result = await getApprovedMentors();

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="mb-8">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
              Find a mentor
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Browse approved mentors by name, company, role, or skill.
            </p>
          </div>
          <MentorDirectory mentors={result.mentors} error={result.error} />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
