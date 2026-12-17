import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function SupabaseDebugPage() {
  const { userId } = await auth();
  if (!userId) redirect('/login');

  let result: { ok: true } | { ok: false; message: string };

  try {
    const supabase = createSupabaseServerClient();
    const { error } = await supabase.from('profiles').select('id').limit(1);

    result = error ? { ok: false, message: error.message } : { ok: true };
  } catch (error) {
    result = {
      ok: false,
      message: error instanceof Error ? error.message : 'Unknown Supabase connection error.',
    };
  }

  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-xl font-semibold">Supabase connection check</h1>
      {result.ok ? (
        <p className="mt-4 text-green-700">ok</p>
      ) : (
        <p className="mt-4 break-words text-red-700" role="alert">
          Error: {result.message}
        </p>
      )}
    </main>
  );
}
