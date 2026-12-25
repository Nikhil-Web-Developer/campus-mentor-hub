import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { isSessionParticipant } from '@/lib/supabase/session-access';

const RUNTIME_MAP: Record<string, { language: string; version: string; filename: string }> = {
  TypeScript: { language: 'typescript', version: '5.0.3', filename: 'main.ts' },
  JavaScript: { language: 'javascript', version: '18.15.0', filename: 'main.js' },
  Python: { language: 'python', version: '3.10.0', filename: 'main.py' },
  'C++': { language: 'c++', version: '10.2.0', filename: 'main.cpp' },
  Java: { language: 'java', version: '15.0.2', filename: 'Main.java' },
  Go: { language: 'go', version: '1.16.2', filename: 'main.go' },
  SQL: { language: 'sqlite3', version: '3.36.0', filename: 'main.sql' },
};

const LANGUAGE_ALIASES: Record<string, keyof typeof RUNTIME_MAP> = {
  typescript: 'TypeScript',
  ts: 'TypeScript',
  javascript: 'JavaScript',
  js: 'JavaScript',
  node: 'JavaScript',
  python: 'Python',
  py: 'Python',
  java: 'Java',
  'c++': 'C++',
  cpp: 'C++',
  go: 'Go',
  golang: 'Go',
  sql: 'SQL',
  sqlite: 'SQL',
  sqlite3: 'SQL',
};

const JUDGE0_LANGUAGE_PATTERNS: Record<string, RegExp> = {
  Python: /^Python\b/i,
  JavaScript: /^JavaScript\b/i,
  TypeScript: /^TypeScript\b/i,
  'C++': /^C\+\+(?:\s|\(|$)/i,
  Java: /^Java\b/i,
  Go: /^Go\b/i,
  SQL: /^(?:SQL|SQLite)\b/i,
};
let judge0LanguageCache: { expiresAt: number; idsByLanguage: Record<string, number> } | null = null;
let judge0LanguageLoad: Promise<Record<string, number>> | null = null;
const executionRateBuckets = new Map<string, number[]>();
const EXECUTION_RATE_LIMIT = 20;
const EXECUTION_RATE_WINDOW_MS = 60_000;

const WANDBOX_COMPILER_PREFIXES: Record<string, string> = {
  Python: 'cpython-',
  JavaScript: 'nodejs-',
  'C++': 'gcc-',
  Java: 'openjdk-',
};
let wandboxCompilerCache: { expiresAt: number; names: string[] } | null = null;
let wandboxCompilerLoad: Promise<string[]> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function resolveRuntime(language: string) {
  const direct = RUNTIME_MAP[language];
  if (direct) return direct;
  const alias = LANGUAGE_ALIASES[language.trim().toLowerCase()];
  return alias ? RUNTIME_MAP[alias] : null;
}

function redactRunnerResponse(body: string): string {
  return body
    .replace(/\bBearer\s+[^\s"']+/gi, 'Bearer [REDACTED]')
    .replace(/("(?:authorization|access_token|refresh_token|token|api[_-]?key|secret)"\s*:\s*")[^"]*(")/gi, '$1[REDACTED]$2')
    .replace(/((?:authorization|access_token|refresh_token|token|api[_-]?key|secret)\s*[=:]\s*)[^\s,;&]+/gi, '$1[REDACTED]')
    .slice(0, 2_000);
}

function checkExecutionRateLimit(userId: string): boolean {
  const now = Date.now();
  const recent = (executionRateBuckets.get(userId) ?? []).filter((time) => now - time < EXECUTION_RATE_WINDOW_MS);
  if (recent.length >= EXECUTION_RATE_LIMIT) {
    executionRateBuckets.set(userId, recent);
    return false;
  }
  recent.push(now);
  executionRateBuckets.set(userId, recent);
  if (executionRateBuckets.size > 5_000) {
    for (const [key, times] of executionRateBuckets) {
      if (times.every((time) => now - time >= EXECUTION_RATE_WINDOW_MS)) executionRateBuckets.delete(key);
    }
  }
  return true;
}

async function getJudge0LanguageIds(): Promise<Record<string, number>> {
  if (judge0LanguageCache && judge0LanguageCache.expiresAt > Date.now()) return judge0LanguageCache.idsByLanguage;
  if (!judge0LanguageLoad) {
    judge0LanguageLoad = (async () => {
      const baseUrl = (process.env.JUDGE0_URL || 'https://ce.judge0.com').replace(/\/$/, '');
      const url = `${baseUrl}/languages`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8_000);
      try {
        const headers: Record<string, string> = {};
        const key = process.env.JUDGE0_API_KEY;
        if (key) headers['X-Auth-Token'] = key;
        const response = await fetch(url, { headers, signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error(`Judge0 language catalog returned HTTP ${response.status}`);
        const catalog: unknown = await response.json();
        if (!Array.isArray(catalog)) throw new Error('Judge0 language catalog response was not an array');
        const ids: Record<string, number> = {};
        for (const [language, pattern] of Object.entries(JUDGE0_LANGUAGE_PATTERNS)) {
          const matches = catalog.filter((entry) => isRecord(entry) && typeof entry.name === 'string' && typeof entry.id === 'number' && pattern.test(entry.name));
          const newest = matches.sort((left, right) => {
            if (!isRecord(left) || !isRecord(right) || typeof left.name !== 'string' || typeof right.name !== 'string') return 0;
            return compareCompilerVersions(left.name, right.name);
          }).at(-1);
          if (isRecord(newest) && typeof newest.id === 'number') ids[language] = newest.id;
        }
        judge0LanguageCache = { idsByLanguage: ids, expiresAt: Date.now() + 15 * 60_000 };
        return ids;
      } finally {
        clearTimeout(timeout);
      }
    })().catch((error: unknown) => {
      console.error('[code-execute] Judge0 language catalog failed', {
        reason: error instanceof Error ? error.message : 'Unknown catalog error',
        usingStaleCache: Boolean(judge0LanguageCache),
      });
      return judge0LanguageCache?.idsByLanguage ?? {};
    }).finally(() => {
      judge0LanguageLoad = null;
    });
  }
  return judge0LanguageLoad;
}

async function getWandboxCompilers(): Promise<string[]> {
  if (wandboxCompilerCache && wandboxCompilerCache.expiresAt > Date.now()) {
    return wandboxCompilerCache.names;
  }
  if (!wandboxCompilerLoad) {
    wandboxCompilerLoad = (async () => {
      const configuredUrl = process.env.WANDBOX_URL || 'https://wandbox.org/api/compile.json';
      const compileUrl = new URL(configuredUrl);
      const listUrl = new URL('/api/list.json', compileUrl);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8_000);
      try {
        const response = await fetch(listUrl, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error(`compiler list returned HTTP ${response.status}`);
        const list: unknown = await response.json();
        if (!Array.isArray(list)) throw new Error('compiler list response was not an array');
        const names = list.flatMap((item) =>
          isRecord(item) && typeof item.name === 'string' ? [item.name] : []
        );
        wandboxCompilerCache = { names, expiresAt: Date.now() + 15 * 60_000 };
        return names;
      } finally {
        clearTimeout(timeoutId);
      }
    })().catch((error: unknown) => {
      console.warn('[code-execute] Wandbox compiler catalog unavailable', {
        reason: error instanceof Error ? error.message : 'Unknown catalog error',
        usingStaleCache: Boolean(wandboxCompilerCache?.names.length),
      });
      return wandboxCompilerCache?.names ?? [];
    }).finally(() => {
      wandboxCompilerLoad = null;
    });
  }
  return wandboxCompilerLoad;
}

function compareCompilerVersions(left: string, right: string): number {
  const leftParts = left.match(/\d+/g)?.map(Number) ?? [];
  const rightParts = right.match(/\d+/g)?.map(Number) ?? [];
  for (let index = 0; index < Math.max(leftParts.length, rightParts.length); index += 1) {
    const difference = (leftParts[index] ?? 0) - (rightParts[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return left.localeCompare(right);
}

async function resolveWandboxCompiler(language: string): Promise<string | null> {
  const normalized = language.trim().toLowerCase();
  const canonicalLanguage = normalized === 'python' || normalized === 'py' ? 'Python'
    : normalized === 'javascript' || normalized === 'js' || normalized === 'node' ? 'JavaScript'
      : normalized === 'cpp' || normalized === 'c++' ? 'C++'
        : normalized === 'java' ? 'Java' : null;
  if (!canonicalLanguage) return null;
  const prefix = WANDBOX_COMPILER_PREFIXES[canonicalLanguage];
  if (!prefix) return null;
  const names = await getWandboxCompilers();
  const candidates = names.filter((name) => name.startsWith(prefix));
  const head = candidates.find((name) => name === `${prefix}head`);
  if (head) return head;
  return candidates.sort(compareCompilerVersions).at(-1) ?? null;
}

async function executeWithJudge0(language: string, code: string) {
  const idsByLanguage = await getJudge0LanguageIds();
  const languageId = idsByLanguage[language];
  if (!languageId) {
    return NextResponse.json({ error: `No active Judge0 language entry was found for ${language}.` }, { status: 503 });
  }
  const configuredUrl = process.env.JUDGE0_URL || 'https://ce.judge0.com';

  let requestUrl: URL;
  try {
    requestUrl = new URL(configuredUrl);
    if (requestUrl.protocol !== 'https:' && requestUrl.protocol !== 'http:') throw new Error('Unsupported protocol');
    requestUrl.pathname = `${requestUrl.pathname.replace(/\/$/, '').replace(/\/languages$/, '').replace(/\/submissions$/, '')}/submissions`.replace(/^\/\//, '/');
    requestUrl.searchParams.set('base64_encoded', 'false');
    requestUrl.searchParams.set('wait', 'true');
  } catch {
    return NextResponse.json({ error: 'JUDGE0_URL must be a valid Judge0 URL.' }, { status: 503 });
  }

  const apiKey = process.env.JUDGE0_API_KEY;
  const apiHost = process.env.JUDGE0_API_HOST;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey && apiHost) {
    headers['X-RapidAPI-Key'] = apiKey;
    headers['X-RapidAPI-Host'] = apiHost;
  } else if (apiKey) {
    headers['X-Auth-Token'] = apiKey;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20_000);
  let response: Response;
  try {
    console.info('[code-execute] Judge0 request', {
      requestUrl: `${requestUrl.origin}${requestUrl.pathname}${requestUrl.search}`,
      hasAuthHeader: Boolean(apiKey),
      languageId,
    });
    response = await fetch(requestUrl, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({ source_code: code, language_id: languageId }),
    });
  } catch (error) {
    const timedOut = controller.signal.aborted;
    console.error('[code-execute] Judge0 request failed', {
      timedOut,
      reason: error instanceof Error ? error.message : 'Unknown network error',
    });
    return NextResponse.json(
      { error: timedOut ? 'Judge0 execution timed out. Please retry.' : 'Could not reach the Judge0 execution service.' },
      { status: timedOut ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const body = await response.text().catch(() => '');
  if (!response.ok) {
    console.error('[code-execute] Judge0 non-2xx response', {
      requestUrl: `${requestUrl.origin}${requestUrl.pathname}${requestUrl.search}`,
      upstreamStatus: response.status,
      hasAuthHeader: Boolean(apiKey),
      responseBodyRedacted: redactRunnerResponse(body),
    });
    const error = response.status === 401 || response.status === 403
      ? 'Judge0 did not authorize this request. Check JUDGE0_API_KEY and JUDGE0_API_HOST.'
      : response.status === 429
        ? 'Judge0 is rate-limiting execution requests. Please wait and try again.'
        : `Judge0 returned HTTP ${response.status}. Please try again later.`;
    return NextResponse.json({ error }, { status: response.status === 429 ? 429 : 502 });
  }

  let result: unknown;
  try {
    result = JSON.parse(body) as unknown;
  } catch {
    return NextResponse.json({ error: 'Judge0 returned an invalid response.' }, { status: 502 });
  }
  const payload = isRecord(result) ? result : {};
  const status = payload.status ?? { description: 'Unknown' };
  let stderr = [payload.stderr, payload.compile_output, payload.message]
    .filter((value): value is string => typeof value === 'string' && value.length > 0)
    .join('\n');
  const statusId = isRecord(status) && typeof status.id === 'number' ? status.id : null;
  const statusDescription = isRecord(status) && typeof status.description === 'string' ? status.description : '';
  if (!stderr && statusId !== null && statusId >= 4) stderr = statusDescription || 'Judge0 reported a non-success execution status.';
  return NextResponse.json({
    stdout: typeof payload.stdout === 'string' ? payload.stdout : '',
    stderr,
    status,
  });
}

async function executeWithWandbox(language: string, code: string) {
  if (!['JavaScript', 'javascript', 'js', 'node'].includes(language)) {
    return NextResponse.json({
      error: `${language} is currently unavailable on the configured Wandbox runtime. JavaScript is the only verified Wandbox language; switch CODE_RUNNER_PROVIDER to another configured provider for this language.`,
    }, { status: 501 });
  }
  const compiler = await resolveWandboxCompiler(language);
  if (!compiler) {
    return NextResponse.json({ error: `No active Wandbox compiler was found for ${language}. Try again later or choose another language.` }, { status: 503 });
  }
  const requestUrl = process.env.WANDBOX_URL || 'https://wandbox.org/api/compile.json';
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20_000);
  let response: Response;
  try {
    console.info('[code-execute] Wandbox request', { requestUrl, language, compiler, hasAuthHeader: false });
    response = await fetch(requestUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ compiler, code }),
    });
  } catch (error) {
    const timedOut = controller.signal.aborted;
    console.error('[code-execute] Wandbox request failed', {
      requestUrl,
      timedOut,
      reason: error instanceof Error ? error.message : 'Unknown network error',
    });
    return NextResponse.json(
      { error: timedOut ? 'Wandbox execution timed out. Please retry.' : 'Could not reach the Wandbox execution service.' },
      { status: timedOut ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const body = await response.text().catch(() => '');
  if (!response.ok) {
    console.error('[code-execute] Wandbox non-2xx response', {
      requestUrl,
      upstreamStatus: response.status,
      hasAuthHeader: false,
      responseBodyRedacted: redactRunnerResponse(body),
    });
    return NextResponse.json(
      { error: response.status === 429 ? 'Wandbox is rate-limiting requests. Please wait and retry.' : `Wandbox returned HTTP ${response.status}. Please retry later.` },
      { status: response.status === 429 ? 429 : 502 }
    );
  }

  let result: unknown;
  try {
    result = JSON.parse(body) as unknown;
  } catch {
    return NextResponse.json({ error: 'Wandbox returned an invalid response.' }, { status: 502 });
  }
  const payload = isRecord(result) ? result : {};
  let stderr = [payload.program_error, payload.compiler_error]
    .filter((value): value is string => typeof value === 'string' && value.length > 0)
    .join('\n');
  const stdout = typeof payload.program_output === 'string' ? payload.program_output : '';
  const containerFailure = /catatonit|failed to exec pid1|no such file or directory/i.test(`${stdout}\n${stderr}`);
  let status = payload.status ?? null;
  if (containerFailure) {
    console.error('[code-execute] Wandbox container launch failure', {
      language,
      compiler,
      responseBodyRedacted: redactRunnerResponse(body),
    });
    stderr = 'Wandbox could not start the selected runtime. Try JavaScript or switch to another configured execution provider.';
    status = 'runtime_unavailable';
  }
  return NextResponse.json({
    stdout: containerFailure ? '' : stdout,
    stderr,
    status,
  });
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!checkExecutionRateLimit(userId)) {
    return NextResponse.json(
      { error: 'You have run code too frequently. Please wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': '60' } }
    );
  }

  let requestBody: unknown;
  try {
    requestBody = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (!isRecord(requestBody) || typeof requestBody.sessionId !== 'string' || typeof requestBody.language !== 'string' || typeof requestBody.code !== 'string') {
    return NextResponse.json({ error: 'A session ID, language, and source code are required.' }, { status: 400 });
  }

  const supabase = createSupabaseAdminClient();
  const { data: session, error: sessionError } = await supabase
    .from('sessions')
    .select('id,mentor_id,student_id,status')
    .eq('id', requestBody.sessionId)
    .abortSignal(AbortSignal.timeout(10_000))
    .maybeSingle();
  if (sessionError) {
    console.error('Could not verify code execution session:', sessionError.message);
    return NextResponse.json({ error: `Could not verify room access: ${sessionError.message}` }, { status: 500 });
  }
  if (!session || !['accepted', 'confirmed'].includes(session.status) || !isSessionParticipant(session, userId)) {
    return NextResponse.json({ error: 'Accepted session not found for the signed-in user.' }, { status: 404 });
  }

  const runtime = resolveRuntime(requestBody.language);
  if (!runtime) {
    return NextResponse.json({ error: `Unsupported language: ${requestBody.language}` }, { status: 400 });
  }
  if (requestBody.code.length > 50_000) {
    return NextResponse.json({ error: 'Source code must be 50,000 characters or fewer.' }, { status: 413 });
  }
  if (requestBody.language === 'Java' && !/\bpublic\s+class\s+Main\b/.test(requestBody.code)) {
    return NextResponse.json({ error: 'Java code must declare `public class Main`.' }, { status: 400 });
  }

  const provider = (process.env.CODE_RUNNER_PROVIDER ?? 'piston').trim().toLowerCase();
  if (provider === 'wandbox') {
    return executeWithWandbox(requestBody.language, requestBody.code);
  }
  if (provider === 'judge0') {
    return executeWithJudge0(requestBody.language, requestBody.code);
  }
  if (provider !== 'piston') {
    return NextResponse.json({ error: `Unsupported CODE_RUNNER_PROVIDER: ${provider}` }, { status: 503 });
  }

  const configuredRunnerUrl = process.env.CODE_RUNNER_URL;
  if (!configuredRunnerUrl) {
    return NextResponse.json(
      {
        error:
          'Code execution is not configured. Set CODE_RUNNER_URL to a self-hosted Piston-compatible execution endpoint.',
      },
      { status: 503 }
    );
  }

  let runnerUrl: URL;
  try {
    runnerUrl = new URL(configuredRunnerUrl);
    if (runnerUrl.protocol !== 'https:' && runnerUrl.protocol !== 'http:') {
      throw new Error('Unsupported protocol');
    }
  } catch {
    return NextResponse.json(
      { error: 'Code execution is unavailable because CODE_RUNNER_URL is invalid.' },
      { status: 503 }
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15_000);
  let runnerResponse: Response;
  const runnerApiKey = process.env.CODE_RUNNER_API_KEY;
  const authHeader = runnerApiKey ? `Bearer ${runnerApiKey}` : undefined;
  const requestUrl = `${runnerUrl.origin}${runnerUrl.pathname}`;
  try {
    const runnerHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authHeader) runnerHeaders.Authorization = authHeader;
    console.info('[code-execute] outbound runner request', {
      requestUrl,
      hasAuthHeader: Boolean(authHeader),
    });
    // Piston execute API: https://github.com/engineer-man/piston#execute-code
    runnerResponse = await fetch(runnerUrl, {
      method: 'POST',
      headers: runnerHeaders,
      signal: controller.signal,
      body: JSON.stringify({
        language: runtime.language,
        version: runtime.version,
        files: [{ name: runtime.filename, content: requestBody.code }],
      }),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown network error.';
    console.error('Configured code runner request failed or timed out:', reason);
    return NextResponse.json(
      { error: controller.signal.aborted ? 'The configured code runner timed out after 15 seconds. Verify CODE_RUNNER_URL and runner availability.' : `The configured code runner could not be reached: ${reason}` },
      { status: controller.signal.aborted ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeoutId);
  }

  if (!runnerResponse.ok) {
    const status = runnerResponse.status;
    const upstreamBody = await runnerResponse.text().catch(() => '[could not read upstream response body]');
    if (status === 401) {
      console.error('[code-execute] runner returned HTTP 401', {
        requestUrl,
        upstreamStatus: status,
        hasAuthHeader: Boolean(authHeader),
        responseBodyRedacted: redactRunnerResponse(upstreamBody),
      });
    } else {
      console.error('[code-execute] non-2xx runner response', {
        requestUrl,
        upstreamStatus: status,
        hasAuthHeader: Boolean(authHeader),
        responseBodyRedacted: redactRunnerResponse(upstreamBody),
      });
    }
    const error = status === 401 || status === 403
      ? 'The code runner did not authorize this request. Public Piston execution is restricted; configure CODE_RUNNER_URL to a self-hosted Piston-compatible endpoint. If that runner requires a key, configure CODE_RUNNER_API_KEY.'
      : `The configured code runner returned HTTP ${status}. Check CODE_RUNNER_URL and the runner service logs.`;
    return NextResponse.json(
      { error },
      { status: 502 }
    );
  }

  let result: unknown;
  try {
    result = await runnerResponse.json();
  } catch {
    return NextResponse.json(
      { error: 'The code execution service returned an invalid response.' },
      { status: 502 }
    );
  }

  const run = isRecord(result) && isRecord(result.run) ? result.run : {};
  const compile = isRecord(result) && isRecord(result.compile) ? result.compile : {};
  const stdout = typeof run.stdout === 'string' ? run.stdout : '';
  const stderr =
    typeof run.stderr === 'string'
      ? run.stderr
      : typeof compile.stderr === 'string'
        ? compile.stderr
        : '';

  const lines: string[] = [];
  if (stdout) lines.push(...stdout.trimEnd().split('\n'));
  if (stderr) lines.push(...stderr.trimEnd().split('\n').map((line) => `Error: ${line}`));
  if (lines.length === 0) lines.push('✓ Executed with no output');

  const status = {
    code: typeof run.code === 'number' ? run.code : null,
    signal: typeof run.signal === 'string' ? run.signal : null,
    description: stderr ? 'Finished with errors' : 'Accepted',
  };
  return NextResponse.json({ stdout, stderr, status });
}
