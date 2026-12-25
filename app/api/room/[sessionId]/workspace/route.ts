import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { isSessionParticipant } from '@/lib/supabase/session-access';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LANGUAGES = new Set(['TypeScript', 'JavaScript', 'Python', 'Java', 'Go', 'SQL']);
const DEFAULT_FILES = [{ name: 'session.ts', language: 'TypeScript', content: '// Start coding collaboratively here...\n' }];
const AUTH_TIMEOUT_MS = 8_000;
const DATABASE_TIMEOUT_MS = 20_000;
const SESSION_QUERY_RETRY_DELAY_MS = 300;

function apiError(error: string, code: string, status: number) {
  return NextResponse.json({ error, code }, { status });
}

async function timed<T>(label: string, operation: () => Promise<T>): Promise<T> {
  const startedAt = Date.now();
  console.info(`[room-workspace] ${label} started`, { startedAt });
  try {
    return await operation();
  } finally {
    console.info(`[room-workspace] ${label} finished`, { durationMs: Date.now() - startedAt });
  }
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms.`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isTransientDatabaseTimeout(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  return /abort|timeout|timed out/i.test(error.message ?? '') ||
    error.code === '57014' || error.code === 'PGRST003';
}

type WorkspaceInput = {
  files: Array<{ name: string; language: string; content: string }>;
  activeFileName: string;
  language: string;
  notes: string;
};

function databaseSignal(requestSignal: AbortSignal): AbortSignal {
  return AbortSignal.any([requestSignal, AbortSignal.timeout(DATABASE_TIMEOUT_MS)]);
}

async function authorize(sessionId: string, requestSignal: AbortSignal) {
  const { userId } = await timed(`Clerk auth session=${sessionId}`, () =>
    withTimeout(auth(), AUTH_TIMEOUT_MS, 'Clerk auth')
  );
  console.info('[room-workspace] Clerk auth result', { authenticated: Boolean(userId) });
  if (!userId) return { error: apiError('Unauthorized', 'UNAUTHORIZED', 401) };
  if (!UUID_PATTERN.test(sessionId)) return { error: apiError('A valid session ID is required', 'INVALID_SESSION_ID', 400) };

  const supabase = createSupabaseAdminClient();
  let session: { id: string; mentor_id: string; student_id: string; status: string } | null = null;
  let error: { message: string; code?: string } | null = null;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    if (requestSignal.aborted) {
      return { error: apiError('Request was cancelled by the client.', 'REQUEST_ABORTED', 408) };
    }
    const result = await timed(`sessions query session=${sessionId} attempt=${attempt}/2`, () =>
      supabase
        .from('sessions')
        .select('id,mentor_id,student_id,status')
        .eq('id', sessionId)
        .abortSignal(databaseSignal(requestSignal))
        .maybeSingle()
    );
    session = result.data;
    error = result.error;
    console.info('[room-workspace] sessions query result', {
      sessionId,
      attempt,
      failed: Boolean(error),
      errorCode: error?.code ?? null,
      errorMessage: error?.message ?? null,
    });
    if (!isTransientDatabaseTimeout(error) || attempt === 2 || requestSignal.aborted) break;
    console.warn('[room-workspace] transient sessions timeout; retrying once', {
      sessionId,
      backoffMs: SESSION_QUERY_RETRY_DELAY_MS,
    });
    await new Promise((resolve) => setTimeout(resolve, SESSION_QUERY_RETRY_DELAY_MS));
  }
  if (error) {
    console.error('Could not verify room workspace access:', error.message);
    const timedOut = /abort|timeout|timed out/i.test(error.message);
    return { error: apiError(timedOut ? 'Session lookup timed out.' : `Could not verify session access: ${error.message}`, timedOut ? 'DATABASE_TIMEOUT' : 'SESSION_LOOKUP_FAILED', timedOut ? 504 : 500) };
  }
  if (!session || !['accepted', 'confirmed'].includes(session.status) || !isSessionParticipant(session, userId)) {
    return { error: apiError('Accepted session not found for the signed-in user.', 'SESSION_NOT_FOUND', 404) };
  }
  return { userId, supabase };
}

export async function GET(request: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  try {
    const { sessionId } = await params;
    const access = await authorize(sessionId, request.signal);
    if ('error' in access) return access.error;
    const { data, error } = await timed(`room_workspaces read query session=${sessionId}`, () =>
      access.supabase
        .from('room_workspaces')
        .select('files,active_file_name,language,session_notes,updated_at')
        .eq('session_id', sessionId)
        .abortSignal(databaseSignal(request.signal))
        .maybeSingle()
    );
    console.info('[room-workspace] room_workspaces read result', { failed: Boolean(error) });
    if (error) {
      const requestAborted = request.signal.aborted;
      const timedOut = isTransientDatabaseTimeout(error);
      return apiError(requestAborted ? 'Request was cancelled by the client.' : timedOut ? 'Workspace read timed out. Retry when the connection is stable.' : `Could not read room workspace: ${error.message}`, requestAborted ? 'REQUEST_ABORTED' : timedOut ? 'DATABASE_TIMEOUT' : 'WORKSPACE_READ_FAILED', requestAborted ? 408 : timedOut ? 504 : 500);
    }
    if (data) return NextResponse.json({ workspace: data });

    // GET stays read-only: a missing row is represented by a default response.
    // The first PUT persists it, avoiding a second DB round trip on room load.
    return NextResponse.json({
      workspace: {
        files: DEFAULT_FILES,
        active_file_name: 'session.ts',
        language: 'TypeScript',
        session_notes: '',
        updated_at: null,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected server error.';
    console.error('Could not load room workspace:', message);
    if (request.signal.aborted) return apiError('Request was cancelled by the client.', 'REQUEST_ABORTED', 408);
    const timedOut = error instanceof Error && /abort|timeout|timed out/i.test(error.message);
    const authTimedOut = error instanceof Error && /clerk auth timed out/i.test(error.message);
    return apiError(
      authTimedOut ? 'Authentication timed out. Please retry.' : timedOut ? 'Workspace request timed out. Please retry.' : `Could not load room workspace: ${message}`,
      authTimedOut ? 'AUTH_TIMEOUT' : timedOut ? 'DATABASE_TIMEOUT' : 'INTERNAL_ERROR',
      timedOut ? 504 : 500
    );
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  try {
    const { sessionId } = await params;
    const access = await authorize(sessionId, request.signal);
    if ('error' in access) return access.error;

    let input: unknown;
    try {
      input = await request.json();
    } catch {
      return apiError('Invalid request body.', 'INVALID_REQUEST_BODY', 400);
    }
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return apiError('Invalid workspace data.', 'INVALID_WORKSPACE_DATA', 400);
    }
    const value = input as Record<string, unknown>;
    const files = value.files;
    if (
      !Array.isArray(files) || files.length < 1 || files.length > 50 ||
      !files.every((file) => file && typeof file === 'object' && !Array.isArray(file) &&
        typeof file.name === 'string' && file.name.length > 0 && file.name.length <= 120 &&
        typeof file.language === 'string' && LANGUAGES.has(file.language) &&
        typeof file.content === 'string' && file.content.length <= 100_000)
    ) {
      return apiError('Workspace files are invalid or too large.', 'INVALID_WORKSPACE_FILES', 400);
    }
    if (
      typeof value.activeFileName !== 'string' || !files.some((file) => file.name === value.activeFileName) ||
      typeof value.language !== 'string' || !LANGUAGES.has(value.language) ||
      typeof value.notes !== 'string' || value.notes.length > 50_000
    ) {
      return apiError('Workspace language, active file, or notes are invalid.', 'INVALID_WORKSPACE_METADATA', 400);
    }

    const workspace: WorkspaceInput = {
      files: files as WorkspaceInput['files'],
      activeFileName: value.activeFileName,
      language: value.language,
      notes: value.notes,
    };
    const { data, error } = await timed(`room_workspaces write upsert session=${sessionId}`, () =>
      access.supabase
        .from('room_workspaces')
        .upsert({
          session_id: sessionId,
          files: workspace.files,
          active_file_name: workspace.activeFileName,
          language: workspace.language,
          session_notes: workspace.notes,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'session_id' })
        .select('files,active_file_name,language,session_notes,updated_at')
        .abortSignal(databaseSignal(request.signal))
        .single()
    );
    console.info('[room-workspace] room_workspaces write result', { failed: Boolean(error) });
    if (error || !data) {
      const message = error?.message ?? 'No workspace row was returned.';
      const requestAborted = request.signal.aborted;
      const timedOut = isTransientDatabaseTimeout(error);
      console.error('Could not save room workspace:', message);
      return apiError(requestAborted ? 'Request was cancelled by the client.' : timedOut ? 'Workspace write timed out. Retry when the connection is stable.' : `Could not save room workspace: ${message}`, requestAborted ? 'REQUEST_ABORTED' : timedOut ? 'DATABASE_TIMEOUT' : 'WORKSPACE_WRITE_FAILED', requestAborted ? 408 : timedOut ? 504 : 500);
    }
    return NextResponse.json({ workspace: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected server error.';
    console.error('Could not save room workspace:', message);
    if (request.signal.aborted) return apiError('Request was cancelled by the client.', 'REQUEST_ABORTED', 408);
    const timedOut = error instanceof Error && /abort|timeout|timed out/i.test(error.message);
    const authTimedOut = error instanceof Error && /clerk auth timed out/i.test(error.message);
    return apiError(
      authTimedOut ? 'Authentication timed out. Please retry.' : timedOut ? 'Workspace save timed out. Please retry.' : `Could not save room workspace: ${message}`,
      authTimedOut ? 'AUTH_TIMEOUT' : timedOut ? 'DATABASE_TIMEOUT' : 'INTERNAL_ERROR',
      timedOut ? 504 : 500
    );
  }
}
