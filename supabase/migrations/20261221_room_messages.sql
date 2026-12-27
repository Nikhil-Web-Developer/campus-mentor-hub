-- Run this once in the Supabase SQL Editor of the SAME project your app uses.

create or replace function public.send_room_message(
  p_session_id uuid,
  p_message_id uuid,
  p_sender_id text,
  p_body text
)
returns setof public.messages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_body text := btrim(coalesce(p_body, ''));
begin
  if char_length(v_body) < 1 or char_length(v_body) > 2000 then
    raise exception 'Message must be between 1 and 2000 characters'
      using errcode = '22023';
  end if;

  -- Only the mentor or the student of an accepted session may send.
  if not exists (
    select 1
    from public.sessions s
    where s.id = p_session_id
      and s.status = 'accepted'
      and (s.mentor_id = p_sender_id or s.student_id = p_sender_id)
  ) then
    raise exception 'Sender is not a participant of an accepted session'
      using errcode = '42501';
  end if;

  -- Idempotent: a retry with the same message id never creates a duplicate.
  insert into public.messages (id, session_id, sender_id, body)
  values (p_message_id, p_session_id, p_sender_id, v_body)
  on conflict (id) do nothing;

  return query
    select m.*
    from public.messages m
    where m.id = p_message_id
      and m.session_id = p_session_id
      and m.sender_id = p_sender_id;
end;
$$;

-- The route passes the sender id itself, so browsers must never call this directly.
revoke all on function public.send_room_message(uuid, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.send_room_message(uuid, uuid, text, text)
  to service_role;

notify pgrst, 'reload schema';

-- Check afterwards (should return one row):
-- select proname, pg_get_function_arguments(oid) as args
-- from pg_proc where proname = 'send_room_message';