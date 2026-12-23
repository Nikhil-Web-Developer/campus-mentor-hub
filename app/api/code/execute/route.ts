import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const RUNTIME_MAP: Record<string, { language: string; version: string; filename: string }> = {
  TypeScript: { language: 'typescript', version: '5.0.3', filename: 'main.ts' },
  JavaScript: { language: 'javascript', version: '18.15.0', filename: 'main.js' },
  Python: { language: 'python', version: '3.10.0', filename: 'main.py' },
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
  go: 'Go',
  golang: 'Go',
  sql: 'SQL',
  sqlite: 'SQL',
  sqlite3: 'SQL',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function resolveRuntime(language: string) {
  const direct = RUNTIME_MAP[language];
  if (direct) return direct;
  const alias = LANGUAGE_ALIASES[language.trim().toLowerCase()];
  return alias ? RUNTIME_MAP[alias] : null;
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let requestBody: unknown;
  try {
    requestBody = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (!isRecord(requestBody) || typeof requestBody.language !== 'string' || typeof requestBody.code !== 'string') {
    return NextResponse.json({ error: 'A language and source code are required.' }, { status: 400 });
  }

  const runtime = resolveRuntime(requestBody.language);
  if (!runtime) {
    return NextResponse.json({ error: `Unsupported language: ${requestBody.language}` }, { status: 400 });
  }
  if (requestBody.code.length > 50_000) {
    return NextResponse.json({ error: 'Source code must be 50,000 characters or fewer.' }, { status: 413 });
  }

  const configuredRunnerUrl = process.env.CODE_RUNNER_URL;
  if (!configuredRunnerUrl) {
    return NextResponse.json(
      {
        error:
          'Code execution is not configured. Set CODE_RUNNER_URL to a trusted sandbox runner (Piston: https://emkc.org/api/v2/piston/execute).',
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
  try {
    // Piston execute API: https://github.com/engineer-man/piston#execute-code
    runnerResponse = await fetch(runnerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        language: runtime.language,
        version: runtime.version,
        files: [{ name: runtime.filename, content: requestBody.code }],
      }),
    });
  } catch {
    console.error('Configured code runner request failed or timed out.');
    return NextResponse.json(
      { error: 'The code execution service is unavailable. Please try again later.' },
      { status: 502 }
    );
  } finally {
    clearTimeout(timeoutId);
  }

  if (!runnerResponse.ok) {
    console.error('Configured code runner returned an unsuccessful response:', runnerResponse.status);
    return NextResponse.json(
      { error: 'The code execution service could not run this request.' },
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

  return NextResponse.json({ lines });
}
