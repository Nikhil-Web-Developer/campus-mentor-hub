alter table public.mentor_profiles
  add column if not exists full_name text;

alter table public.mentor_applications
  add column if not exists full_name text,
  add column if not exists availability jsonb not null default '[]'::jsonb,
  add column if not exists status text not null default 'draft';

update public.mentor_profiles mp
set full_name = p.full_name
from public.profiles p
where p.user_id = mp.user_id
  and mp.full_name is null
  and p.full_name is not null;

update public.mentor_applications application
set full_name = p.full_name
from public.profiles p
where p.user_id = application.user_id
  and application.full_name is null
  and p.full_name is not null;

update public.mentor_applications application
set status = case
  when application.submitted_at is null then 'draft'
  when mentor.status in ('pending', 'approved', 'rejected') then mentor.status
  else 'pending'
end
from public.mentor_profiles mentor
where mentor.user_id = application.user_id;

update public.mentor_applications
set status = 'draft'
where status not in ('draft', 'pending', 'approved', 'rejected');

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'mentor_applications_status_check'
      and conrelid = 'public.mentor_applications'::regclass
  ) then
    alter table public.mentor_applications
      add constraint mentor_applications_status_check
      check (status in ('draft', 'pending', 'approved', 'rejected'));
  end if;
end
$$;

create or replace function public.sync_mentor_application_review_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.mentor_applications
  set status = new.status
  where user_id = new.user_id
    and new.status in ('pending', 'approved', 'rejected');
  return new;
end;
$$;

drop trigger if exists sync_mentor_application_review_status
  on public.mentor_profiles;
create trigger sync_mentor_application_review_status
  after update of status on public.mentor_profiles
  for each row
  when (old.status is distinct from new.status)
  execute function public.sync_mentor_application_review_status();

create or replace function public.mark_mentor_application_pending()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.mentor_applications
  set status = 'pending'
  where user_id = new.user_id;
  return new;
end;
$$;

drop trigger if exists mark_mentor_application_pending
  on public.mentor_applications;
create trigger mark_mentor_application_pending
  after update of submitted_at on public.mentor_applications
  for each row
  when (new.submitted_at is not null and old.submitted_at is distinct from new.submitted_at)
  execute function public.mark_mentor_application_pending();
