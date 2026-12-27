-- Player pictures and news images. Run after the initial schema.
-- Safe to run on a league that already has data, and safe to run twice.
begin;

alter table public.news add column if not exists image_url text check (image_url ~ '^https?://');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- Administrators manage player pictures; administrators and editors manage news images.
drop policy if exists "media read" on storage.objects;
drop policy if exists "media upload" on storage.objects;
drop policy if exists "media delete" on storage.objects;

create policy "media read" on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.is_staff());
create policy "media upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (
    (name like 'players/%' and public.is_admin()) or (name like 'news/%' and public.is_staff())));
create policy "media delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (
    (name like 'players/%' and public.is_admin()) or (name like 'news/%' and public.is_staff())));

commit;
