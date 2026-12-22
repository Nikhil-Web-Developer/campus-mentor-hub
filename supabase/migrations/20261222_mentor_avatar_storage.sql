insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'mentor-avatars',
  'mentor-avatars',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read mentor avatars" on storage.objects;
create policy "Public can read mentor avatars"
  on storage.objects
  for select
  using (bucket_id = 'mentor-avatars');

drop policy if exists "Mentors can upload their own avatar" on storage.objects;
create policy "Mentors can upload their own avatar"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'mentor-avatars'
    and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub')
    and array_length(storage.foldername(name), 1) = 1
    and storage.filename(name) ~ '^avatar\.(jpg|png|webp)$'
  );

drop policy if exists "Mentors can update their own avatar" on storage.objects;
create policy "Mentors can update their own avatar"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'mentor-avatars'
    and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub')
    and array_length(storage.foldername(name), 1) = 1
    and storage.filename(name) ~ '^avatar\.(jpg|png|webp)$'
  )
  with check (
    bucket_id = 'mentor-avatars'
    and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub')
    and array_length(storage.foldername(name), 1) = 1
    and storage.filename(name) ~ '^avatar\.(jpg|png|webp)$'
  );
