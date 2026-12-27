create or replace function public.send_room_message(
  p_session_id uuid,
  p_message_id uuid,
  p_sender_id text,
  p_body text
)
returns setof public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved_message public.messages%rowtype;
begin
  if char_length(btrim(p_body)) < 1 or char_length(p_body) > 2000 then
    raise exception 'Message must be between 1 and 2000 characters.'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.sessions s
    where s.id = p_session_id
      and s.status = 'accepted'
      and (s.mentor_id = p_sender_id or s.student_id = p_sender_id)
  ) then
    raise exception 'This accepted session was not found for the signed-in user.'
      using errcode = '42501';
  end if;

  insert into public.messages as existing_message (id, session_id, sender_id, body)
  values (p_message_id, p_session_id, p_sender_id, btrim(p_body))
  on conflict (id) do update
    set id = existing_message.id
    where existing_message.session_id = excluded.session_id
      and existing_message.sender_id = excluded.sender_id
      and existing_message.body = excluded.body
  returning * into saved_message;

  if not found then
    raise exception 'Message ID was already used for different content.'
      using errcode = '23505';
  end if;

  return next saved_message;
end;
$$;

revoke all on function public.send_room_message(uuid, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.send_room_message(uuid, uuid, text, text)
  to service_role;
