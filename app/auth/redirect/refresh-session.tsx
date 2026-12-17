'use client';

import { useAuth } from '@clerk/nextjs';
import { useEffect, useState } from 'react';

export function RefreshSession({ destination }: { destination: string }) {
  const { getToken } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    getToken({ skipCache: true })
      .then((token) => {
        if (!token) throw new Error('Clerk did not return a refreshed session token.');
        if (!cancelled) window.location.replace(destination);
      })
      .catch((refreshError: unknown) => {
        console.error('Failed to refresh the Clerk session token.', refreshError);
        if (!cancelled) {
          setError('We could not refresh your session. Please reload this page to try again.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [destination, getToken]);

  return error ? (
    <main className="mx-auto max-w-lg p-8 text-center">
      <p role="alert">{error}</p>
      <button className="mt-4 underline" onClick={() => window.location.reload()}>
        Retry
      </button>
    </main>
  ) : (
    <main className="p-8 text-center" aria-live="polite">
      Refreshing your session…
    </main>
  );
}
