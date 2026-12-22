'use client';

import { useMemo } from 'react';
import { useAuth } from '@clerk/nextjs';
import { createClient } from '@supabase/supabase-js';

export function useSupabaseClient() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.'
    );
  }

  return useMemo(
    () =>
      createClient(supabaseUrl, supabasePublishableKey, {
        accessToken: async () =>
          isLoaded && isSignedIn ? getToken({ skipCache: true }) : null,
      }),
    [getToken, isLoaded, isSignedIn, supabaseUrl, supabasePublishableKey]
  );
}
