create table if not exists public.room_workspaces (
  session_id uuid primary key references public.sessions(id) on delete cascade,
  files jsonb not null default '[{"name":"session.ts","language":"TypeScript","content":"// Start coding collaboratively here...\n"}]'::jsonb,
  active_file_name text not null default 'session.ts',
  language text not null default 'TypeScript',
  session_notes text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.room_workspaces enable row level security;
revoke all on table public.room_workspaces from public, anon, authenticated;
grant all on table public.room_workspaces to service_role;

notify pgrst, 'reload schema';
