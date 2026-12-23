-- Reaffirm that BOTH Clerk participants can read sessions / messages / broadcasts.
-- Policies use (select auth.jwt() ->> 'sub') so the claim is evaluated once per statement
-- and always compared as text against mentor_id / student_id (Clerk user ids).

alter table public.sessions enable row level security;
grant select on table public.sessions to authenticated;

drop policy if exists "Assigned participants can read sessions"
  on public.sessions;
create policy "Assigned participants can read sessions"
  on public.sessions
  for select
  to authenticated
  using (
    mentor_id = (select auth.jwt() ->> 'sub')
    or student_id = (select auth.jwt() ->> 'sub')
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
          s.mentor_id = (select auth.jwt() ->> 'sub')
          or s.student_id = (select auth.jwt() ->> 'sub')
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
    sender_id = (select auth.jwt() ->> 'sub')
    and exists (
      select 1
      from public.sessions s
      where s.id = messages.session_id
        and s.status = 'accepted'
        and (
          s.mentor_id = (select auth.jwt() ->> 'sub')
          or s.student_id = (select auth.jwt() ->> 'sub')
        )
    )
  );

drop policy if exists "Accepted session participants can receive room broadcasts"
  on realtime.messages;
create policy "Accepted session participants can receive room broadcasts"
  on realtime.messages
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.sessions s
      where s.status = 'accepted'
        and (
          s.mentor_id = (select auth.jwt() ->> 'sub')
          or s.student_id = (select auth.jwt() ->> 'sub')
        )
        and realtime.topic() in (
          'webrtc-' || s.id::text,
          'code-' || s.id::text
        )
    )
  );

drop policy if exists "Accepted session participants can send room broadcasts"
  on realtime.messages;
create policy "Accepted session participants can send room broadcasts"
  on realtime.messages
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.sessions s
      where s.status = 'accepted'
        and (
          s.mentor_id = (select auth.jwt() ->> 'sub')
          or s.student_id = (select auth.jwt() ->> 'sub')
        )
        and realtime.topic() in (
          'webrtc-' || s.id::text,
          'code-' || s.id::text
        )
    )
  );
