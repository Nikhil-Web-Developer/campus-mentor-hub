grant select, insert on table realtime.messages to authenticated;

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
          s.mentor_id = (auth.jwt() ->> 'sub')
          or s.student_id = (auth.jwt() ->> 'sub')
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
          s.mentor_id = (auth.jwt() ->> 'sub')
          or s.student_id = (auth.jwt() ->> 'sub')
        )
        and realtime.topic() in (
          'webrtc-' || s.id::text,
          'code-' || s.id::text
        )
    )
  );
