-- Phase 1: Mentor interests, weekly availability, and persistent session bookings
-- NOTE: Verify that (auth.jwt() ->> 'sub') matches the Clerk user ID expression
-- used in your existing RLS policies on profiles, mentor_profiles, and mentor_applications.

-- 1) Optional public interests / mentorship topics on mentor_profiles
alter table public.mentor_profiles
  add column if not exists interests text[] not null default '{}';

-- 2) Shared updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 3) Weekly mentor availability (one row per active day/time slot)
create table if not exists public.mentor_availability (
  id uuid primary key default gen_random_uuid(),
  mentor_id text not null references public.profiles(user_id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6), -- 0 = Sunday .. 6 = Saturday
  slot_time text not null, -- e.g. '09:00', '14:30' (24-hour HH:MM in mentor timezone)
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

-- 4) Persistent session bookings
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  mentor_id text not null references public.profiles(user_id) on delete cascade,
  student_id text not null references public.profiles(user_id) on delete cascade,
  scheduled_date date not null,
  slot_time text not null, -- 24-hour HH:MM in mentor timezone
  duration_minutes smallint not null check (duration_minutes in (30, 60)),
  topic text not null check (char_length(trim(topic)) between 1 and 120),
  notes text check (notes is null or char_length(notes) <= 2000),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled', 'completed')),
  hourly_rate_snapshot numeric(10, 2) check (hourly_rate_snapshot is null or hourly_rate_snapshot >= 0),
  price_snapshot numeric(10, 2) check (price_snapshot is null or price_snapshot >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_slot_time_format check (slot_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  constraint bookings_no_self_booking check (mentor_id <> student_id)
);

-- Prevent double-booking the same mentor + date + time while pending or accepted
create unique index if not exists idx_bookings_unique_active_slot
  on public.bookings (mentor_id, scheduled_date, slot_time)
  where status in ('pending', 'accepted');

create index if not exists idx_bookings_student_id
  on public.bookings (student_id, scheduled_date desc);

create index if not exists idx_bookings_mentor_id
  on public.bookings (mentor_id, scheduled_date desc);

drop trigger if exists trg_bookings_updated_at on public.bookings;
create trigger trg_bookings_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

-- Prevent tampering with immutable booking fields during status updates
create or replace function public.enforce_booking_immutable_fields()
returns trigger
language plpgsql
as $$
begin
  if new.id <> old.id
    or new.mentor_id <> old.mentor_id
    or new.student_id <> old.student_id
    or new.scheduled_date <> old.scheduled_date
    or new.slot_time <> old.slot_time
    or new.duration_minutes <> old.duration_minutes
    or new.topic <> old.topic
    or new.notes is distinct from old.notes
    or new.hourly_rate_snapshot is distinct from old.hourly_rate_snapshot
    or new.price_snapshot is distinct from old.price_snapshot
    or new.created_at <> old.created_at
  then
    raise exception 'Only booking status may be updated.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_bookings_immutable_fields on public.bookings;
create trigger trg_bookings_immutable_fields
  before update on public.bookings
  for each row execute function public.enforce_booking_immutable_fields();

alter table public.bookings enable row level security;

drop policy if exists "Students and mentors can view their own bookings" on public.bookings;
create policy "Students and mentors can view their own bookings"
  on public.bookings
  for select
  using (
    student_id = (auth.jwt() ->> 'sub')
    or mentor_id = (auth.jwt() ->> 'sub')
  );

drop policy if exists "Students can create pending bookings for approved mentors" on public.bookings;
create policy "Students can create pending bookings for approved mentors"
  on public.bookings
  for insert
  with check (
    student_id = (auth.jwt() ->> 'sub')
    and status = 'pending'
    and exists (
      select 1
      from public.mentor_profiles mp
      where mp.user_id = bookings.mentor_id
        and mp.status = 'approved'
    )
  );

drop policy if exists "Students can cancel their own pending or accepted bookings" on public.bookings;
create policy "Students can cancel their own pending or accepted bookings"
  on public.bookings
  for update
  using (
    student_id = (auth.jwt() ->> 'sub')
    and status in ('pending', 'accepted')
  )
  with check (
    student_id = (auth.jwt() ->> 'sub')
    and status = 'cancelled'
  );

drop policy if exists "Mentors can update status of their own bookings" on public.bookings;
create policy "Mentors can update status of their own bookings"
  on public.bookings
  for update
  using (
    mentor_id = (auth.jwt() ->> 'sub')
    and status in ('pending', 'accepted')
  )
  with check (
    mentor_id = (auth.jwt() ->> 'sub')
    and status in ('accepted', 'declined', 'completed', 'cancelled')
  );
