import { notFound } from 'next/navigation';
import { BookingForm } from '@/components/booking-form';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { getApprovedMentorById } from '@/lib/supabase/mentors';

export default async function BookingPage(props: { params: Promise<{ mentorId: string }> }) {
  const { mentorId } = await props.params;
  const result = await getApprovedMentorById(mentorId);

  if (result.error) {
    return (
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center text-sm text-destructive">
            Booking details could not be loaded. {result.error}
          </p>
        </main>
        <SiteFooter />
      </div>
    );
  }

  if (!result.mentor) notFound();

  return <BookingForm mentor={result.mentor} />;
}
