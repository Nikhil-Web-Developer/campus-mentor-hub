'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';

export function RoomLoadFallback({ message }: { message: string }) {
  const router = useRouter();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <div>
        <h1 className="font-display text-xl font-semibold text-foreground">Room temporarily unavailable</h1>
        <p role="alert" className="mt-2 max-w-lg text-sm text-muted-foreground">{message}</p>
      </div>
      <Button onClick={() => router.refresh()}>Retry loading room</Button>
    </main>
  );
}
