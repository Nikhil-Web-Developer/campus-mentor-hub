alter table public.sessions enable row level security;
grant select on table public.sessions to authenticated;

drop policy if exists "Assigned participants can read sessions"
  on public.sessions;
create policy "Assigned participants can read sessions"
  on public.sessions
  for select
  to authenticated
  using (
    mentor_id = (auth.jwt() ->> 'sub')
    or student_id = (auth.jwt() ->> 'sub')
  );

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
