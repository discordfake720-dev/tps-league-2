-- Admin-chosen clean sheets (0, 0.5 or 1). Adds ONE empty column and updates the
-- result-saving function. No existing rows are changed or deleted. Run once.
begin;

-- Empty means "automatic": GK/DF get 1 when their team conceded nothing.
alter table public.player_match_stats
  add column clean_sheet numeric(2,1) check (clean_sheet in (0, 0.5, 1));

create or replace function public.save_result(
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
  insert into public.player_match_stats (fixture_id, player_id, team_id, goals, assists, clean_sheet)
  select p_fixture, s.player_id, s.team_id, coalesce(s.goals, 0), coalesce(s.assists, 0), s.clean_sheet
  from jsonb_to_recordset(coalesce(p_stats, '[]'::jsonb))
       as s(player_id uuid, team_id uuid, goals int, assists int, clean_sheet numeric);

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

commit;
