'use client';

import { useMemo } from 'react';
import { useSession } from '@clerk/nextjs';
import { createClient } from '@supabase/supabase-js';

export function useSupabaseClient() {
  const { session } = useSession();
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
        accessToken: async () => (session ? session.getToken() : null),
      }),
    [session, supabaseUrl, supabasePublishableKey]
  );
}
