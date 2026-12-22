import 'server-only';

import { auth } from '@clerk/nextjs/server';
import { createClient } from '@supabase/supabase-js';

type RequestTokenProvider = () => Promise<string | null>;

export function createSupabaseServerClient(requestTokenProvider?: RequestTokenProvider) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.'
    );
  }

  return createClient(supabaseUrl, supabasePublishableKey, {
    accessToken: async () => {
      if (requestTokenProvider) return requestTokenProvider();
      const { getToken } = await auth();
      return getToken();
    },
  });
}
