// Knockout brackets are derived from the draw and the match results, so
// winners move on by themselves.

export const FINALS = 99; // bracket number of the stage between bracket winners

/** Seed numbers in bracket order, e.g. 8 -> [1,8,4,5,2,7,3,6]. */
export function seedOrder(size) {
  let order = [1];
  while (order.length < size) order = order.flatMap((s) => [s, order.length * 2 + 1 - s]);
  return order;
}

export function roundName(round, total) {
  const fromEnd = total - round;
  if (fromEnd === 0) return 'Final';
  if (fromEnd === 1) return 'Semi-final';
  if (fromEnd === 2) return 'Quarter-final';
  return `Round of ${2 ** (fromEnd + 1)}`;
}

export const totalRounds = (teamCount) => Math.max(1, Math.ceil(Math.log2(teamCount)));
export const bracketLetter = (index) => String.fromCharCode(65 + index);

/** The competition's brackets as lists of team ids (null = bye), in match order. */
export function drawOf({ draw, seeds }) {
  if (draw) return draw;
  // Older competitions only stored a seeding list.
  return [seedOrder(2 ** totalRounds(seeds.length)).map((s) => seeds[s - 1] ?? null)];
}

export function winnerOf(fixture, result) {
  if (!fixture || !result || fixture.status !== 'completed') return null;
  const margin = result.home_score - result.away_score || (result.home_pens ?? 0) - (result.away_pens ?? 0);
  if (margin === 0) return null;
  return margin > 0 ? fixture.home_team_id : fixture.away_team_id;
}

// entrants: [{ team: id | null, bye: boolean }], a power of two long.
function knockout(entrants, bracket, fixtureAt, resultByFixture) {
  const rounds = [];
  let current = entrants;
  for (let round = 1; current.length > 1; round += 1) {
    const ties = [];
    for (let slot = 0; slot < current.length / 2; slot += 1) {
      const [a, b] = [current[slot * 2], current[slot * 2 + 1]];
      const fixture = fixtureAt.get(`${bracket}:${round}:${slot}`) ?? null;
      const result = fixture ? resultByFixture.get(fixture.id) ?? null : null;
      const bye = a.bye || b.bye;
      const teams = fixture ? [fixture.home_team_id, fixture.away_team_id] : [a.team, b.team];
      const winner = bye ? (a.bye ? b.team : a.team) : winnerOf(fixture, result);
      ties.push({ bracket, round, slot, teams, fixture, result, bye, winner });
    }
    rounds.push(ties);
    current = ties.map((t) => ({ team: t.winner, bye: false }));
  }
  return { bracket, rounds, champion: current[0].team };
}

/** Returns { brackets, finals, champion }. */
export function buildCompetition(competition, fixtures, results) {
  const resultByFixture = new Map(results.map((r) => [r.fixture_id, r]));
  const fixtureAt = new Map(
    fixtures
      .filter((f) => f.competition_id === competition.id)
      .map((f) => [`${f.bracket ?? 0}:${f.round}:${f.slot}`, f]),
  );
  const brackets = drawOf(competition).map((list, i) =>
    knockout(list.map((team) => ({ team, bye: !team })), i, fixtureAt, resultByFixture),
  );

  let finals = null;
  if (competition.finals && brackets.length > 1) {
    const size = 2 ** totalRounds(brackets.length);
    let byes = size - brackets.length;
    // With an odd number, the first brackets' winners skip the first finals round.
    const entrants = brackets.flatMap((b) => {
      const entry = { team: b.champion, bye: false };
      if (byes === 0) return [entry];
      byes -= 1;
      return [entry, { team: null, bye: true }];
    });
    finals = knockout(entrants, FINALS, fixtureAt, resultByFixture);
  }

  const champion = finals ? finals.champion : brackets.length === 1 ? brackets[0].champion : null;
  return { brackets, finals, champion };
}

/** "Semi-final", "Bracket B final" ... for a knockout fixture. */
export function tieLabel(competition, bracket, round) {
  const draw = drawOf(competition);
  if (bracket === FINALS) return roundName(round, totalRounds(draw.length));
  const name = roundName(round, totalRounds(draw[bracket]?.length ?? 2));
  return draw.length > 1 ? `Bracket ${bracketLetter(bracket)} ${name.toLowerCase()}` : name;
}
