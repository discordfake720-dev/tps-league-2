-- Playoffs, cup competitions, penalties and Man of the Match.
-- Run after the two earlier migrations. Run once.
begin;

create table public.competitions (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) > 0),
  type        text not null check (type in ('playoff', 'cup')),
  season      text not null,
  seeds       uuid[] not null check (cardinality(seeds) between 2 and 16),
  published   boolean not null default false,
  created_at  timestamptz not null default now()
);

-- A knockout match is a normal fixture that belongs to a competition.
alter table public.fixtures
  add column competition_id uuid references public.competitions (id) on delete cascade,
  add column round int check (round > 0),
  add column slot int check (slot >= 0),
  add constraint knockout_position check ((competition_id is null) = (round is null) and (round is null) = (slot is null)),
  add constraint one_match_per_tie unique (competition_id, round, slot);

alter table public.results
  add column motm_player_id uuid references public.players (id) on delete set null,
  add column home_pens int check (home_pens between 0 and 99),
  add column away_pens int check (away_pens between 0 and 99);

alter table public.league_settings
  add column playoff_places int not null default 4 check (playoff_places between 0 and 16);

-- Has a team from this tie already been drawn into a later round?
create function public.tie_has_followup(f public.fixtures) returns boolean
language sql stable set search_path = '' as
$$
  select f.competition_id is not null and exists (
    select 1 from public.fixtures n
    where n.competition_id = f.competition_id and n.round > f.round
      and (n.home_team_id in (f.home_team_id, f.away_team_id) or n.away_team_id in (f.home_team_id, f.away_team_id)))
$$;

create function public.guard_knockout_delete() returns trigger
language plpgsql set search_path = '' as
$$
begin
  -- Deleting the whole competition is allowed; deleting an earlier tie is not.
  if exists (select 1 from public.competitions where id = old.competition_id) and public.tie_has_followup(old) then
    raise exception 'Delete the later-round match for these teams first.';
  end if;
  return old;
end
$$;
create trigger guard_knockout_delete before delete on public.fixtures
  for each row execute function public.guard_knockout_delete();

create function public.guard_seeds() returns trigger
language plpgsql set search_path = '' as
$$
begin
  if (select count(*) <> count(distinct s) from unnest(new.seeds) s) then
    raise exception 'Each team can only be entered once.';
  end if;
  if exists (select 1 from unnest(new.seeds) s where not exists (select 1 from public.teams t where t.id = s)) then
    raise exception 'One of the teams no longer exists.';
  end if;
  if tg_op = 'UPDATE' and (new.seeds <> old.seeds or new.season <> old.season)
     and exists (select 1 from public.fixtures where competition_id = new.id) then
    raise exception 'Delete this competition''s matches before changing its teams or season.';
  end if;
  return new;
end
$$;
create trigger guard_seeds before insert or update on public.competitions
  for each row execute function public.guard_seeds();

create function public.guard_team_in_competition() returns trigger
language plpgsql security definer set search_path = '' as
$$
begin
  if exists (select 1 from public.competitions where old.id = any (seeds)) then
    raise exception 'This team is in a cup or playoff bracket. Remove it there first, or mark the team inactive.';
  end if;
  return old;
end
$$;
create trigger guard_team_in_competition before delete on public.teams
  for each row execute function public.guard_team_in_competition();

drop function public.save_result(uuid, int, int, text, text, jsonb);

create function public.save_result(
  p_fixture uuid, p_home int, p_away int, p_status text, p_report text, p_stats jsonb,
  p_motm uuid default null, p_home_pens int default null, p_away_pens int default null
) returns void
language plpgsql security definer set search_path = '' as
$$
declare
  f public.fixtures;
  old_result public.results;
  level_tie boolean;
begin
  if not public.is_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_status not in ('live', 'completed') then
    raise exception 'Status must be live or completed.';
  end if;
  select * into f from public.fixtures where id = p_fixture for update;
  if not found then raise exception 'Fixture not found.'; end if;

  level_tie := f.competition_id is not null and p_home = p_away;
  if not level_tie then
    p_home_pens := null;
    p_away_pens := null;
  elsif p_status = 'completed' and (p_home_pens is null or p_away_pens is null or p_home_pens = p_away_pens) then
    raise exception 'A knockout match needs a winner. Enter the penalty shoot-out score.';
  end if;

  -- Don't let a correction change who went through once the next round is set.
  select * into old_result from public.results where fixture_id = p_fixture;
  if found and public.tie_has_followup(f) and (
       p_status <> 'completed'
       -- Compare who goes through: the score decides, penalties only if level.
       or sign(coalesce(nullif(p_home - p_away, 0), p_home_pens - p_away_pens, 0))
          <> sign(coalesce(nullif(old_result.home_score - old_result.away_score, 0),
                           old_result.home_pens - old_result.away_pens, 0))) then
    raise exception 'The winner is already in the next round. Delete that match before changing who won.';
  end if;

  insert into public.results (fixture_id, home_score, away_score, report, motm_player_id, home_pens, away_pens)
  values (p_fixture, p_home, p_away, nullif(trim(p_report), ''), p_motm, p_home_pens, p_away_pens)
  on conflict (fixture_id) do update
    set home_score = excluded.home_score, away_score = excluded.away_score, report = excluded.report,
        motm_player_id = excluded.motm_player_id, home_pens = excluded.home_pens,
        away_pens = excluded.away_pens, updated_at = now();

  delete from public.player_match_stats where fixture_id = p_fixture;
  insert into public.player_match_stats (fixture_id, player_id, team_id, goals, assists)
  select p_fixture, s.player_id, s.team_id, coalesce(s.goals, 0), coalesce(s.assists, 0)
  from jsonb_to_recordset(coalesce(p_stats, '[]'::jsonb))
       as s(player_id uuid, team_id uuid, goals int, assists int);

  if exists (select 1 from public.player_match_stats
             where fixture_id = p_fixture and team_id not in (f.home_team_id, f.away_team_id)) then
    raise exception 'A listed player is not in either team.';
  end if;
  if p_motm is not null and not exists (
    select 1 from public.player_match_stats where fixture_id = p_fixture and player_id = p_motm) then
    raise exception 'The Man of the Match must be someone who played.';
  end if;
  if exists (
    select 1 from public.player_match_stats where fixture_id = p_fixture group by team_id
    having sum(goals) > case when team_id = f.home_team_id then p_home else p_away end
        or sum(assists) > case when team_id = f.home_team_id then p_home else p_away end
  ) then
    raise exception 'Player goals or assists add up to more than the team score.';
  end if;

  update public.fixtures set status = p_status where id = p_fixture;
end
$$;

create or replace function public.clear_result(p_fixture uuid) returns void
language plpgsql security definer set search_path = '' as
$$
declare
  f public.fixtures;
begin
  if not public.is_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into f from public.fixtures where id = p_fixture;
  if public.tie_has_followup(f) then
    raise exception 'The winner is already in the next round. Delete that match first.';
  end if;
  delete from public.results where fixture_id = p_fixture;
  update public.fixtures set status = 'scheduled' where id = p_fixture;
end
$$;

-- ------------------------------------------------------------ privileges and RLS
revoke all on public.competitions from anon, authenticated;
grant select on public.competitions to anon, authenticated;
grant insert, update, delete on public.competitions to authenticated;
grant all on public.competitions to service_role;
revoke execute on function public.save_result(uuid, int, int, text, text, jsonb, uuid, int, int) from public, anon;
grant execute on function public.save_result(uuid, int, int, text, text, jsonb, uuid, int, int) to authenticated;

alter table public.competitions enable row level security;
create policy "published or staff" on public.competitions for select using (published or public.is_staff());
create policy "admin write" on public.competitions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Matches of an unpublished competition stay hidden, along with their results.
drop policy "public read" on public.fixtures;
create policy "visible fixtures" on public.fixtures for select using (
  competition_id is null or exists (select 1 from public.competitions c where c.id = competition_id));
drop policy "public read" on public.results;
create policy "visible results" on public.results for select using (
  exists (select 1 from public.fixtures f where f.id = fixture_id));
drop policy "public read" on public.player_match_stats;
create policy "visible stats" on public.player_match_stats for select using (
  exists (select 1 from public.fixtures f where f.id = fixture_id));

commit;
