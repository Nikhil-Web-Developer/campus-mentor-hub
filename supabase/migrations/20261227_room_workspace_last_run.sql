alter table public.room_workspaces
  add column if not exists last_run jsonb;

notify pgrst, 'reload schema';
