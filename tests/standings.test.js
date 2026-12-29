import test from 'node:test';
import assert from 'node:assert/strict';
import { computePlayerStats, computeStandings } from '../src/lib/standings.js';
import { demoData } from '../src/data/demo.js';

const settings = { current_season: 'S', points_win: 3, points_draw: 1, points_loss: 0 };
const teams = ['a', 'b', 'c'].map((id) => ({ id, name: id.toUpperCase() }));
const match = (id, home, away, status = 'completed', season = 'S') => ({
  id, season, status, home_team_id: home, away_team_id: away, kickoff: `2026-01-0${id}T12:00:00Z`,
});
const score = (fixture_id, home_score, away_score) => ({ fixture_id, home_score, away_score });

test('points, goal difference and order', () => {
  const table = computeStandings(teams, [match(1, 'a', 'b'), match(2, 'b', 'c'), match(3, 'c', 'a')],
    [score(1, 2, 0), score(2, 1, 1), score(3, 0, 3)], settings);
  assert.deepEqual(table.map((r) => [r.team.id, r.points, r.gd]), [['a', 6, 5], ['c', 1, -3], ['b', 1, -2]].sort((x, y) => y[1] - x[1] || y[2] - x[2]));
  assert.deepEqual(table[0].form, ['W', 'W']);
});

test('live, scheduled and other-season matches are not counted', () => {
  const fixtures = [match(1, 'a', 'b', 'live'), match(2, 'a', 'b', 'scheduled'), match(3, 'a', 'b', 'completed', 'OLD')];
  const table = computeStandings(teams, fixtures, [score(1, 1, 0), score(3, 1, 0)], settings);
  assert.ok(table.every((r) => r.played === 0));
});

test('player statistics only count completed matches', () => {
  const stats = [{ fixture_id: 1, player_id: 'p', goals: 2, assists: 1 }, { fixture_id: 2, player_id: 'p', goals: 5, assists: 0 }];
  const totals = computePlayerStats([match(1, 'a', 'b'), match(2, 'a', 'b', 'live')], stats, settings);
  assert.deepEqual(totals.get('p'), { appearances: 1, goals: 2, assists: 1, cleanSheets: 0, motm: 0 });
});

test('demonstration data is internally consistent', () => {
  const table = computeStandings(demoData.teams, demoData.fixtures, demoData.results, demoData.settings);
  const sum = (key) => table.reduce((n, r) => n + r[key], 0);
  assert.equal(sum('gf'), sum('ga'));
  assert.equal(sum('won'), sum('lost'));
  assert.ok(table.every((r) => r.played === 10));
  for (const t of demoData.transfers) {
    assert.equal(demoData.players.find((p) => p.id === t.player_id).team_id, t.to_team_id);
    assert.notEqual(t.from_team_id, t.to_team_id);
  }
});

test('clean sheets and awards', () => {
  const players = [{ id: 'gk', position: 'GK' }, { id: 'fw', position: 'FW' }];
  const stats = ['gk', 'fw'].map((player_id) => ({ fixture_id: 1, player_id, team_id: 'a', goals: 0, assists: 0 }));
  const totals = computePlayerStats([match(1, 'a', 'b')], stats, settings, [{ ...score(1, 1, 0), motm_player_id: 'fw' }], players);
  assert.equal(totals.get('gk').cleanSheets, 1);
  assert.equal(totals.get('fw').cleanSheets, 0);
  assert.equal(totals.get('fw').motm, 1);
});

test('cup matches do not change the league table', () => {
  const cup = { ...match(1, 'a', 'b'), competition_id: 'c' };
  assert.ok(computeStandings(teams, [cup], [score(1, 4, 0)], settings).every((r) => r.played === 0));
});

test('admin-chosen clean sheets override the automatic one and allow halves', () => {
  const fixtures = [1, 2, 3].map((id) => ({ id, season: 's', status: 'completed', home_team_id: 'h', away_team_id: 'a' }));
  const results = [{ fixture_id: 1, home_score: 0, away_score: 2 }, { fixture_id: 2, home_score: 1, away_score: 0 }, { fixture_id: 3, home_score: 0, away_score: 0 }];
  const line = (fixture_id, clean_sheet) => ({ fixture_id, player_id: 'd', team_id: 'h', goals: 0, assists: 0, clean_sheet });
  const totals = computePlayerStats(fixtures, [line(1, 0.5), line(2, null), line(3, 0)], { current_season: 's' }, results, [{ id: 'd', position: 'DF' }]);
  assert.equal(totals.get('d').cleanSheets, 1.5);
});
