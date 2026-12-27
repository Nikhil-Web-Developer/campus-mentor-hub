create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  type text not null,
  session_id uuid references public.sessions(id) on delete cascade,
  title text not null,
  body text,
  created_at timestamptz default now(),
  read_at timestamptz
);

create index if not exists idx_notifications_user_created_at on public.notifications (user_id, created_at desc);
create index if not exists idx_notifications_unread_user on public.notifications (user_id) where read_at is null;
create unique index if not exists idx_notifications_unread_mentor_joined_session
  on public.notifications (user_id, session_id)
  where type = 'mentor_joined' and read_at is null;
alter table public.notifications enable row level security;
notify pgrst, 'reload schema';
