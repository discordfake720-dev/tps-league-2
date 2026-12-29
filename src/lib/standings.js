// Pure functions: league standings and player statistics are always derived
// from match data, never typed in by hand.

export function computeStandings(teams, fixtures, results, settings) {
  const season = settings.current_season;
  const points = { W: settings.points_win, D: settings.points_draw, L: settings.points_loss };
  const rows = new Map(
    teams
      .filter((t) => t.active !== false)
      .map((t) => [t.id, { team: t, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, points: 0, form: [] }]),
  );
  const resultByFixture = new Map(results.map((r) => [r.fixture_id, r]));

  const played = fixtures
    .filter((f) => !f.competition_id && f.season === season && f.status === 'completed' && resultByFixture.has(f.id))
    .sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));

  for (const f of played) {
    const r = resultByFixture.get(f.id);
    const sides = [
      [rows.get(f.home_team_id), r.home_score, r.away_score],
      [rows.get(f.away_team_id), r.away_score, r.home_score],
    ];
    for (const [row, scored, conceded] of sides) {
      if (!row) continue;
      const outcome = scored > conceded ? 'W' : scored < conceded ? 'L' : 'D';
      row.played += 1;
      row.won += outcome === 'W' ? 1 : 0;
      row.drawn += outcome === 'D' ? 1 : 0;
      row.lost += outcome === 'L' ? 1 : 0;
      row.gf += scored;
      row.ga += conceded;
      row.gd = row.gf - row.ga;
      row.points += points[outcome];
      row.form = [...row.form, outcome].slice(-5);
    }
  }

  return [...rows.values()]
    .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf || a.team.name.localeCompare(b.team.name))
    .map((row, i) => ({ ...row, position: i + 1 }));
}

/**
 * Map of player id -> season totals, counting league, cup and playoff matches.
 * Clean sheets go to goalkeepers and defenders: the value the admin chose (0, 0.5
 * or 1), otherwise 1 if their team conceded nothing.
 */
export function computePlayerStats(fixtures, stats, settings, results = [], players = []) {
  const counted = new Map(
    fixtures.filter((f) => f.season === settings.current_season && f.status === 'completed').map((f) => [f.id, f]),
  );
  const resultByFixture = new Map(results.map((r) => [r.fixture_id, r]));
  const position = new Map(players.map((p) => [p.id, p.position]));
  const totals = new Map();

  for (const s of stats) {
    const fixture = counted.get(s.fixture_id);
    if (!fixture) continue;
    const t = totals.get(s.player_id) ?? { ...NO_STATS };
    const result = resultByFixture.get(s.fixture_id);
    t.appearances += 1;
    t.goals += s.goals;
    t.assists += s.assists;
    if (result) {
      const conceded = s.team_id === fixture.home_team_id ? result.away_score : result.home_score;
      if (['GK', 'DF'].includes(position.get(s.player_id))) t.cleanSheets += Number(s.clean_sheet ?? (conceded === 0 ? 1 : 0));
      if (result.motm_player_id === s.player_id) t.motm += 1;
    }
    totals.set(s.player_id, t);
  }
  return totals;
}

export const NO_STATS = Object.freeze({ appearances: 0, goals: 0, assists: 0, cleanSheets: 0, motm: 0 });
