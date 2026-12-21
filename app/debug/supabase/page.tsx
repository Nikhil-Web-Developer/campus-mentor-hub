import { auth, clerkClient } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

function decodeJwtPayload(token: string): Record<string, unknown> {
  const payload = token.split('.')[1];
  if (!payload) throw new Error('Clerk returned a token without a JWT payload.');

  const decoded: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  if (typeof decoded !== 'object' || decoded === null || Array.isArray(decoded)) {
    throw new Error('The Clerk token payload is not a JSON object.');
  }
  return decoded as Record<string, unknown>;
}

function isProfileRole(value: unknown): value is 'student' | 'mentor' {
  return value === 'student' || value === 'mentor';
}

function getTokenRole(claims: Record<string, unknown>): string | null {
  if (typeof claims.role === 'string') return claims.role;

  const metadata = claims.metadata;
  if (typeof metadata === 'object' && metadata !== null && !Array.isArray(metadata)) {
    const role = (metadata as Record<string, unknown>).role;
    if (typeof role === 'string') return role;
  }
  return null;
}

export default async function SupabaseDebugPage() {
  const { userId, getToken } = await auth();
  if (!userId) redirect('/login');

  let result: { ok: true; count: number } | { ok: false; message: string };
  let tokenClaims: Record<string, unknown> | null = null;
  let tokenError: string | null = null;
  let profileRole: 'student' | 'mentor' | null = null;
  let profileRoleError: string | null = null;
  let token: string | null = null;

  try {
    token = await getToken();
    if (!token) throw new Error('Clerk did not return a session token.');
    tokenClaims = decodeJwtPayload(token);
  } catch (error) {
    tokenError = error instanceof Error ? error.message : 'Unknown token diagnostic error.';
  }

  try {
    const client = await clerkClient();
    const user = await client.users.getUser(userId);
    profileRole = isProfileRole(user.publicMetadata.role) ? user.publicMetadata.role : null;
  } catch (error) {
    profileRoleError = error instanceof Error ? error.message : 'Could not load the Clerk profile role.';
  }

  if (!profileRole && !profileRoleError) {
    profileRoleError = 'No valid student or mentor role exists in Clerk publicMetadata.role.';
  }

  if (!token) {
    result = {
      ok: false,
      message: tokenError ?? 'Clerk did not return a session token.',
    };
  } else {
    try {
      const supabase = createSupabaseServerClient(token);
      const { count, error } = await supabase
        .from('profiles')
        .select('user_id', { count: 'exact', head: true });

      if (error) {
        result = { ok: false, message: error.message };
      } else if (count === null) {
        result = { ok: false, message: 'Supabase did not return a visible row count.' };
      } else {
        result = { ok: true, count };
      }
    } catch (error) {
      result = {
        ok: false,
        message: error instanceof Error ? error.message : 'Unknown Supabase connection error.',
      };
    }
  }

  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-xl font-semibold">Supabase connection check</h1>
      {result.ok ? (
        <p className="mt-4 text-green-700">ok — {result.count} visible rows</p>
      ) : (
        <p className="mt-4 break-words text-red-700" role="alert">
          Error: {result.message}
        </p>
      )}
      <section className="mt-8 space-y-4">
        <h2 className="text-lg font-semibold">Clerk token sent to Supabase</h2>
        {tokenError ? (
          <p role="alert" className="break-words text-red-700">{tokenError}</p>
        ) : tokenClaims ? (
          <dl className="space-y-3">
            <div>
              <dt className="font-medium">sub</dt>
              <dd className="break-all">{String(tokenClaims.sub ?? '—')}</dd>
            </div>
            <div>
              <dt className="font-medium">role</dt>
              <dd>{getTokenRole(tokenClaims) ?? '—'}</dd>
            </div>
            <div>
              <dt className="font-medium">metadata claim</dt>
              <dd>
                <pre className="mt-1 overflow-x-auto rounded bg-muted p-3 text-sm">
                  {JSON.stringify(tokenClaims.metadata ?? null, null, 2)}
                </pre>
              </dd>
            </div>
          </dl>
        ) : null}
        <h2 className="pt-2 text-lg font-semibold">ensureUserProfile arguments</h2>
        <dl className="space-y-2">
          <div>
            <dt className="font-medium">user_id</dt>
            <dd className="break-all">{userId}</dd>
          </div>
          <div>
            <dt className="font-medium">role</dt>
            <dd>{profileRole ?? 'Not called: no valid student or mentor role'}</dd>
          </div>
        </dl>
        <p className="text-sm text-muted-foreground">
          The auth redirect passes the Clerk user&apos;s publicMetadata.role after validating it
          as student or mentor. During signup completion, the existing valid public metadata
          role takes precedence; otherwise the selected signup role is saved to public metadata
          and passed to ensureUserProfile.
        </p>
        {profileRoleError && <p role="status" className="text-sm text-muted-foreground">{profileRoleError}</p>}
        <p className="text-xs text-muted-foreground">The JWT itself is never displayed or logged; only its decoded payload claims are shown.</p>
      </section>
    </main>
  );
}
