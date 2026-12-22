create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  sender_id text not null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists messages_session_created_at_idx
  on public.messages (session_id, created_at);

alter table public.messages enable row level security;

grant select, insert on table public.messages to authenticated;

drop policy if exists "Accepted session participants can read messages"
  on public.messages;
create policy "Accepted session participants can read messages"
  on public.messages
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.sessions s
      where s.id = messages.session_id
        and s.status = 'accepted'
        and (
          s.mentor_id = (auth.jwt() ->> 'sub')
          or s.student_id = (auth.jwt() ->> 'sub')
        )
    )
  );

drop policy if exists "Accepted session participants can send messages"
  on public.messages;
create policy "Accepted session participants can send messages"
  on public.messages
  for insert
  to authenticated
  with check (
    sender_id = (auth.jwt() ->> 'sub')
    and exists (
      select 1
      from public.sessions s
      where s.id = messages.session_id
        and s.status = 'accepted'
        and (
          s.mentor_id = (auth.jwt() ->> 'sub')
          or s.student_id = (auth.jwt() ->> 'sub')
        )
    )
  );

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
