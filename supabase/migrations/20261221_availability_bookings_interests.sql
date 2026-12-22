-- Phase 1: Mentor interests and weekly availability
-- NOTE: Verify that (auth.jwt() ->> 'sub') matches the Clerk user ID expression
-- used in your existing RLS policies on profiles, mentor_profiles, and mentor_applications.

-- Optional public interests / mentorship topics on mentor_profiles
alter table public.mentor_profiles
  add column if not exists interests text[] not null default '{}';

-- Shared updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Weekly mentor availability (one row per active day/time slot)
create table if not exists public.mentor_availability (
  id uuid primary key default gen_random_uuid(),
  mentor_id text not null references public.profiles(user_id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  slot_time text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mentor_availability_unique_slot unique (mentor_id, day_of_week, slot_time),
  constraint mentor_availability_slot_time_format check (slot_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
);

create index if not exists idx_mentor_availability_mentor_id
  on public.mentor_availability (mentor_id)
  where is_active = true;

drop trigger if exists trg_mentor_availability_updated_at on public.mentor_availability;
create trigger trg_mentor_availability_updated_at
  before update on public.mentor_availability
  for each row execute function public.set_updated_at();

alter table public.mentor_availability enable row level security;

drop policy if exists "Anyone can view active availability for approved mentors" on public.mentor_availability;
create policy "Anyone can view active availability for approved mentors"
  on public.mentor_availability
  for select
  using (
    is_active = true
    and exists (
      select 1
      from public.mentor_profiles mp
      where mp.user_id = mentor_availability.mentor_id
        and mp.status = 'approved'
    )
  );

drop policy if exists "Mentors can view all their own availability" on public.mentor_availability;
create policy "Mentors can view all their own availability"
  on public.mentor_availability
  for select
  using (mentor_id = (auth.jwt() ->> 'sub'));

drop policy if exists "Mentors can insert their own availability" on public.mentor_availability;
create policy "Mentors can insert their own availability"
  on public.mentor_availability
  for insert
  with check (mentor_id = (auth.jwt() ->> 'sub'));

drop policy if exists "Mentors can update their own availability" on public.mentor_availability;
create policy "Mentors can update their own availability"
  on public.mentor_availability
  for update
  using (mentor_id = (auth.jwt() ->> 'sub'))
  with check (mentor_id = (auth.jwt() ->> 'sub'));

drop policy if exists "Mentors can delete their own availability" on public.mentor_availability;
create policy "Mentors can delete their own availability"
  on public.mentor_availability
  for delete
  using (mentor_id = (auth.jwt() ->> 'sub'));

-- Persist session requests and expose them only to the assigned participants.
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  mentor_id text not null references public.profiles(user_id) on delete cascade,
  student_id text not null references public.profiles(user_id) on delete cascade,
  starts_at timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled', 'completed')),
  duration_min smallint not null check (duration_min in (30, 60)),
  topic text not null check (char_length(btrim(topic)) between 1 and 120),
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  constraint sessions_different_participants check (mentor_id <> student_id)
);

create index if not exists idx_sessions_mentor_starts_at
  on public.sessions (mentor_id, starts_at);

create index if not exists idx_sessions_student_starts_at
  on public.sessions (student_id, starts_at);

alter table public.sessions enable row level security;

revoke all on table public.sessions from public, anon, authenticated;
grant select, insert on table public.sessions to authenticated;
grant update (status) on table public.sessions to authenticated;

drop policy if exists "Assigned participants can read sessions" on public.sessions;
create policy "Assigned participants can read sessions"
  on public.sessions
  for select
  to authenticated
  using (
    mentor_id = (auth.jwt() ->> 'sub')
    or student_id = (auth.jwt() ->> 'sub')
  );

drop policy if exists "Students can create sessions with approved mentors" on public.sessions;
create policy "Students can create sessions with approved mentors"
  on public.sessions
  for insert
  to authenticated
  with check (
    student_id = (auth.jwt() ->> 'sub')
    and status = 'pending'
    and starts_at > now()
    and exists (
      select 1
      from public.profiles p
      where p.user_id = (auth.jwt() ->> 'sub')
        and p.role = 'student'
    )
    and exists (
      select 1
      from public.mentor_profiles mp
      where mp.user_id = sessions.mentor_id
        and mp.status = 'approved'
    )
  );

drop policy if exists "Assigned mentors can update session status" on public.sessions;
create policy "Assigned mentors can update session status"
  on public.sessions
  for update
  to authenticated
  using (mentor_id = (auth.jwt() ->> 'sub'))
  with check (mentor_id = (auth.jwt() ->> 'sub'));
