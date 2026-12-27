-- Several brackets (A, B, C...) inside one competition, with chosen matchups
-- and an optional finals stage between the bracket winners. Run once, after
-- the earlier migrations. Existing competitions keep working.
begin;

-- draw: one list per bracket, teams in match order; null is a bye.
-- e.g. [["teamA","teamB","teamC","teamD"], ["teamE","teamF","teamG",null]]
alter table public.competitions
  add column draw jsonb,
  add column finals boolean not null default false,
  drop constraint competitions_seeds_check,
  add constraint competitions_seeds_check check (cardinality(seeds) between 2 and 64);

-- bracket 0 = A, 1 = B ...; 99 = finals stage.
alter table public.fixtures
  add column bracket int not null default 0 check (bracket between 0 and 99),
  drop constraint one_match_per_tie,
  add constraint one_match_per_tie unique (competition_id, bracket, round, slot);

create or replace function public.tie_has_followup(f public.fixtures) returns boolean
language sql stable set search_path = '' as
$$
  select f.competition_id is not null and exists (
    select 1 from public.fixtures n
    where n.competition_id = f.competition_id and (n.bracket, n.round) > (f.bracket, f.round)
      and (n.home_team_id in (f.home_team_id, f.away_team_id) or n.away_team_id in (f.home_team_id, f.away_team_id)))
$$;

create or replace function public.guard_seeds() returns trigger
language plpgsql set search_path = '' as
$$
declare
  b jsonb;
begin
  if new.draw is not null then
    if jsonb_typeof(new.draw) <> 'array' or jsonb_array_length(new.draw) not between 1 and 8 then
      raise exception 'A competition needs between 1 and 8 brackets.';
    end if;
    for b in select value from jsonb_array_elements(new.draw) loop
      if jsonb_typeof(b) <> 'array' or jsonb_array_length(b) not in (2, 4, 8, 16) then
        raise exception 'Each bracket needs 1, 2, 4 or 8 matches.';
      end if;
      if exists (select 1 from generate_series(0, jsonb_array_length(b) - 1, 2) i
                 where b ->> i is null and b ->> (i + 1) is null) then
        raise exception 'Every match needs at least one team.';
      end if;
    end loop;
    -- The list of entrants always follows the draw.
    new.seeds := array(
      select t.value::uuid
      from jsonb_array_elements(new.draw) with ordinality d(value, n),
           jsonb_array_elements_text(d.value) with ordinality t(value, m)
      where t.value is not null
      order by d.n, t.m);
  end if;

  if (select count(*) <> count(distinct s) from unnest(new.seeds) s) then
    raise exception 'Each team can only be entered once.';
  end if;
  if exists (select 1 from unnest(new.seeds) s where not exists (select 1 from public.teams t where t.id = s)) then
    raise exception 'One of the teams no longer exists.';
  end if;
  if tg_op = 'UPDATE' and exists (select 1 from public.fixtures where competition_id = new.id) then
    if new.seeds <> old.seeds or new.season <> old.season or new.draw is distinct from old.draw then
      raise exception 'Delete this competition''s matches before changing its brackets, teams or season.';
    end if;
  end if;
  if tg_op = 'UPDATE' and old.finals and not new.finals
     and exists (select 1 from public.fixtures where competition_id = new.id and bracket = 99) then
    raise exception 'Delete the finals matches before turning the finals stage off.';
  end if;
  return new;
end
$$;

commit;
