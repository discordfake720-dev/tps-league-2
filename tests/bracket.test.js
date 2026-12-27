import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCompetition, FINALS, roundName, seedOrder, tieLabel } from '../src/lib/bracket.js';

const competition = (n) => ({ id: 'c', seeds: Array.from({ length: n }, (_, i) => `t${i + 1}`) });
const tie = (id, round, slot, home, away) => ({
  id, competition_id: 'c', round, slot, status: 'completed', home_team_id: home, away_team_id: away,
});

test('seeding keeps the top two apart until the final', () => {
  assert.deepEqual(seedOrder(8), [1, 8, 4, 5, 2, 7, 3, 6]);
  assert.equal(roundName(1, 3), 'Quarter-final');
});

test('top seeds get byes when the field is not 2, 4, 8 or 16', () => {
  const [{ rounds }] = buildCompetition(competition(6), [], []).brackets;
  assert.equal(rounds.length, 3);
  assert.deepEqual(rounds[0].filter((t) => t.bye).map((t) => t.winner), ['t1', 't2']);
  assert.deepEqual(rounds[1][0].teams, ['t1', null]);
});

test('winners advance, including on penalties', () => {
  const fixtures = [tie('a', 1, 0, 't1', 't4'), tie('b', 1, 1, 't2', 't3'), tie('f', 2, 0, 't4', 't2')];
  const results = [
    { fixture_id: 'a', home_score: 1, away_score: 1, home_pens: 3, away_pens: 5 },
    { fixture_id: 'b', home_score: 2, away_score: 0 },
    { fixture_id: 'f', home_score: 0, away_score: 1 },
  ];
  const bracket = buildCompetition(competition(4), fixtures, results);
  assert.deepEqual(bracket.brackets[0].rounds[1][0].teams, ['t4', 't2']);
  assert.equal(bracket.champion, 't2');
});

test('several brackets use the chosen matchups and feed a finals stage', () => {
  const cup = { id: 'c', finals: true, draw: [['a', 'b', 'c', 'd'], ['e', 'f'], ['g', null]] };
  const fixtures = [{ ...tie('x', 1, 0, 'e', 'f'), bracket: 1 }];
  const results = [{ fixture_id: 'x', home_score: 0, away_score: 2 }];
  const { brackets, finals, champion } = buildCompetition(cup, fixtures, results);
  assert.deepEqual(brackets[0].rounds[0].map((t) => t.teams), [['a', 'b'], ['c', 'd']]);
  assert.deepEqual(brackets.map((b) => b.champion), [null, 'f', 'g']);
  // Three winners: A waits, B plays C.
  assert.deepEqual(finals.rounds[0][1].teams, ['f', 'g']);
  assert.equal(finals.rounds[0][0].bye, true);
  assert.equal(champion, null);
  assert.equal(tieLabel(cup, 0, 1), 'Bracket A semi-final');
  assert.equal(tieLabel(cup, FINALS, 2), 'Final');
});
