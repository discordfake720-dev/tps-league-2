-- Discord announcements. Only ADDS two tables and two functions; it does not
-- change or remove anything you already have. Run once.
begin;

-- Members who pressed "Turn on DMs" in Discord. Written only by the server.
create table public.discord_subscribers (
  discord_id  text primary key check (discord_id ~ '^[0-9]{5,25}$'),
  username    text not null default '',
  created_at  timestamptz not null default now()
);

create table public.announcements (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null,
  title       text not null,
  message     text not null,
  path        text not null,
  in_channel  boolean not null default false,
  total       integer not null default 0,
  sent        integer not null default 0,
  failed      integer not null default 0,
  pending     text[] not null default '{}',   -- Discord ids still to be messaged
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);

revoke all on public.discord_subscribers, public.announcements from anon, authenticated;
grant all on public.discord_subscribers, public.announcements to service_role;
alter table public.discord_subscribers enable row level security;
alter table public.announcements enable row level security;

-- Takes the next few recipients off the list, so two tabs can't DM them twice.
create function public.claim_announcement_batch(p_id uuid, p_size integer)
returns text[] language plpgsql security definer set search_path = '' as
$$
declare batch text[];
begin
  select pending[1:p_size] into batch from public.announcements where id = p_id for update;
  update public.announcements set pending = pending[p_size + 1:] where id = p_id;
  return coalesce(batch, '{}');
end
$$;

-- Records what happened to a batch; p_release goes back on the list.
create function public.record_announcement(p_id uuid, p_sent integer, p_failed integer, p_release text[])
returns public.announcements language sql security definer set search_path = '' as
$$
  update public.announcements
     set sent = sent + p_sent, failed = failed + p_failed, pending = p_release || pending
   where id = p_id
  returning *;
$$;

revoke all on function public.claim_announcement_batch(uuid, integer) from public, anon, authenticated;
revoke all on function public.record_announcement(uuid, integer, integer, text[]) from public, anon, authenticated;
grant execute on function public.claim_announcement_batch(uuid, integer) to service_role;
grant execute on function public.record_announcement(uuid, integer, integer, text[]) to service_role;

commit;
