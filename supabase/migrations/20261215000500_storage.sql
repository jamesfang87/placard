-- Supabase Storage bucket for Field Capture photos.
-- Bucket limits enforce JPEG/WebP only and a 5 MB ceiling before RLS runs.
-- Paths must be "<auth.uid()>/<file>" so users can only upload into their folder.
-- Public read keeps card image URLs simple; deletions/takedowns use service role.

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'capture-photos',
  'capture-photos',
  true,
  5242880,
  array['image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Capture photos are publicly readable" on storage.objects;
create policy "Capture photos are publicly readable"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'capture-photos');

drop policy if exists "Users upload capture photos to their own folder"
  on storage.objects;
create policy "Users upload capture photos to their own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'capture-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
