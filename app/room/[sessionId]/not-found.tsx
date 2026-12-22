import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function RoomNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <h1 className="font-display text-2xl font-semibold text-foreground">Room unavailable</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This session was not found, is not accepted, or you are not a participant.
      </p>
      <Button className="mt-6" asChild>
        <Link href="/auth/redirect">Back to dashboard</Link>
      </Button>
    </main>
  );
}
