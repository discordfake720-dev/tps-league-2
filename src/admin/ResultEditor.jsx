import { useState } from 'react';
import { saveResult } from '../lib/api';
import { useLeague } from '../lib/LeagueContext';
import { Modal, useAction } from './ui';

export default function ResultEditor({ fixture, onClose }) {
  const { data, teamById, resultByFixture } = useLeague();
  const existing = resultByFixture.get(fixture.id);
  const { run, busy, error } = useAction();

  const [score, setScore] = useState({ home: existing?.home_score ?? '', away: existing?.away_score ?? '' });
  const [status, setStatus] = useState(fixture.status === 'live' ? 'live' : 'completed');
  const [report, setReport] = useState(existing?.report ?? '');
  const [motm, setMotm] = useState(existing?.motm_player_id ?? '');
  const [pens, setPens] = useState({ home: existing?.home_pens ?? '', away: existing?.away_pens ?? '' });
  const shootout = Boolean(fixture.competition_id) && score.home !== '' && Number(score.home) === Number(score.away);
  const [lineup, setLineup] = useState(() =>
    Object.fromEntries(
      data.stats.filter((s) => s.fixture_id === fixture.id).map((s) => [s.player_id, { team_id: s.team_id, goals: s.goals, assists: s.assists, clean_sheet: s.clean_sheet ?? '' }]),
    ),
  );

  const toggle = (player, teamId, on) =>
    setLineup((current) => {
      const next = { ...current };
      if (on) next[player.id] = { team_id: teamId, goals: 0, assists: 0, clean_sheet: '' };
      else delete next[player.id];
      return next;
    });

  const setStat = (playerId, key, value) =>
    setLineup((current) => ({ ...current, [playerId]: { ...current[playerId], [key]: value } }));

  const submit = async (e) => {
    e.preventDefault();
    const stats = Object.entries(lineup).map(([player_id, s]) => ({
      player_id, team_id: s.team_id, goals: Number(s.goals) || 0, assists: Number(s.assists) || 0,
      clean_sheet: (s.clean_sheet ?? '') === '' ? null : Number(s.clean_sheet),
    }));
    const ok = await run(
      () => saveResult({
        p_fixture: fixture.id, p_home: Number(score.home), p_away: Number(score.away),
        p_status: status, p_report: report, p_stats: stats,
        p_motm: lineup[motm] ? motm : null,
        p_home_pens: shootout && pens.home !== '' ? Number(pens.home) : null,
        p_away_pens: shootout && pens.away !== '' ? Number(pens.away) : null,
      }),
      'Result saved and table updated',
    );
    if (ok) onClose();
  };

  const squad = (teamId) =>
    data.players
      // Current squad, plus anyone already listed who has since moved on.
      .filter((p) => (lineup[p.id] ? lineup[p.id].team_id === teamId : p.team_id === teamId))
      .sort((a, b) => (a.shirt_number ?? 100) - (b.shirt_number ?? 100));

  const sides = [['home', fixture.home_team_id], ['away', fixture.away_team_id]];

  return (
    <Modal title="Match result" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-grid">
          {sides.map(([side, teamId]) => (
            <label className="field" key={side}>
              <span>{teamById.get(teamId)?.name} goals</span>
              <input type="number" min="0" max="99" required value={score[side]} onChange={(e) => setScore({ ...score, [side]: e.target.value })} />
            </label>
          ))}
          {shootout && sides.map(([side, teamId]) => (
            <label className="field" key={`pens-${side}`}>
              <span>{teamById.get(teamId)?.name} penalties</span>
              <input type="number" min="0" max="99" required={status === 'completed'} value={pens[side]} onChange={(e) => setPens({ ...pens, [side]: e.target.value })} />
            </label>
          ))}
          <label className="field">
            <span>Match status</span>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="completed">Full time (counts in the table)</option>
              <option value="live">Live (not counted yet)</option>
            </select>
          </label>
          <label className="field">
            <span>Man of the Match (tick who played first)</span>
            <select value={lineup[motm] ? motm : ''} onChange={(e) => setMotm(e.target.value)}>
              <option value="">Not chosen</option>
              {Object.keys(lineup)
                .map((id) => data.players.find((p) => p.id === id))
                .filter(Boolean)
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="field wide">
            <span>Match notes (optional)</span>
            <textarea rows={3} value={report} onChange={(e) => setReport(e.target.value)} />
          </label>
          {sides.map(([side, teamId]) => (
            <fieldset key={side} className="field">
              <legend>{teamById.get(teamId)?.name}: who played</legend>
              <div className="stat-row" aria-hidden="true"><span>Player</span><span>Goals</span><span>Assists</span></div>
              {squad(teamId).map((p) => {
                const s = lineup[p.id];
                return (
                  <div className="stat-row" key={p.id}>
                    <label>
                      <input type="checkbox" checked={Boolean(s)} onChange={(e) => toggle(p, teamId, e.target.checked)} />
                      <span>{p.name}</span>
                    </label>
                    {['goals', 'assists'].map((key) => (
                      <input
                        key={key}
                        type="number"
                        min="0"
                        max="99"
                        aria-label={`${p.name} ${key}`}
                        disabled={!s}
                        value={s?.[key] ?? ''}
                        onChange={(e) => setStat(p.id, key, e.target.value)}
                      />
                    ))}
                    {s && (p.position === 'GK' || p.position === 'DF') && (
                      <label className="clean-sheet">
                        <span>Clean sheet</span>
                        <select aria-label={`${p.name} clean sheet`} value={s.clean_sheet === '' ? '' : String(Number(s.clean_sheet))} onChange={(e) => setStat(p.id, 'clean_sheet', e.target.value)}>
                          <option value="">Automatic</option>
                          <option value="0">None</option>
                          <option value="0.5">Half (0.5)</option>
                          <option value="1">Full (1)</option>
                        </select>
                      </label>
                    )}
                  </div>
                );
              })}
              {!squad(teamId).length && <p>No registered players.</p>}
            </fieldset>
          ))}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <button type="button" className="button ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="button" disabled={busy}>{busy ? 'Saving…' : 'Save result'}</button>
        </div>
      </form>
    </Modal>
  );
}
