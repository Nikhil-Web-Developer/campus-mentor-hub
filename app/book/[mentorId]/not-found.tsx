import Link from 'next/link';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { Button } from '@/components/ui/button';

export default function BookingMentorNotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-semibold text-foreground">Mentor not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This mentor doesn’t exist or isn’t currently approved, so a session can’t be booked.
        </p>
        <Button className="mt-6" asChild>
          <Link href="/#mentors">Browse mentors</Link>
        </Button>
      </main>
      <SiteFooter />
    </div>
  );
}
