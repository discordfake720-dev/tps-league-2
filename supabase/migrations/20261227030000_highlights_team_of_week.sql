-- Highlight videos and Team of the Week. Run once, after the earlier migrations.
begin;

alter table public.fixtures add column video_url text
  check (video_url ~ '^https://(www\.|m\.)?(youtube\.com|youtu\.be)/');
alter table public.news add column video_url text
  check (video_url ~ '^https://(www\.|m\.)?(youtube\.com|youtu\.be)/');

-- picks: player ids in formation order, goalkeeper first.
create table public.team_of_week (
  id          uuid primary key default gen_random_uuid(),
  season      text not null,
  title       text not null check (length(trim(title)) > 0),
  formation   text not null check (formation ~ '^[1-5](-[1-5]){0,3}$'),
  picks       jsonb not null check (jsonb_typeof(picks) = 'array'),
  published   boolean not null default false,
  created_at  timestamptz not null default now()
);

revoke all on public.team_of_week from anon, authenticated;
grant select on public.team_of_week to anon, authenticated;
grant insert, update, delete on public.team_of_week to authenticated;
grant all on public.team_of_week to service_role;

alter table public.team_of_week enable row level security;
create policy "published or staff" on public.team_of_week for select using (published or public.is_staff());
create policy "staff write" on public.team_of_week for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

commit;
