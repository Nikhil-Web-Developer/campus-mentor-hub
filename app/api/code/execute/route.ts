import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const RUNTIME_MAP: Record<string, { language: string; version: string }> = {
  TypeScript: { language: 'typescript', version: '5.0.3' },
  JavaScript: { language: 'javascript', version: '18.15.0' },
  Python: { language: 'python', version: '3.10.0' },
  Java: { language: 'java', version: '15.0.2' },
  Go: { language: 'go', version: '1.16.2' },
  SQL: { language: 'sqlite3', version: '3.36.0' },
};

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { language, code } = await req.json();
  const runtime = RUNTIME_MAP[language];
  if (!runtime) {
    return NextResponse.json({ error: `Unsupported language: ${language}` }, { status: 400 });
  }

  try {
    const res = await fetch('https://emkc.org', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: runtime.language,
        version: runtime.version,
        files: [{ content: String(code ?? '') }],
      }),
    });

    if (!res.ok) {
      return NextResponse.json({ error: 'Code runner service unavailable' }, { status: 502 });
    }

    const data = await res.json();
    const stdout: string = data?.run?.stdout ?? '';
    const stderr: string = data?.run?.stderr ?? data?.compile?.stderr ?? '';

    const lines: string[] = [];
    if (stdout) lines.push(...stdout.trimEnd().split('\n'));
    if (stderr) lines.push(...stderr.trimEnd().split('\n').map((l: string) => `Error: ${l}`));
    if (lines.length === 0) lines.push('✓ Executed with no output');

    return NextResponse.json({ lines });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Execution failed' },
      { status: 500 }
    );
  }
}
