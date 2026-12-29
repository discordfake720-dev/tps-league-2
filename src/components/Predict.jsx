import { useCallback, useEffect, useState } from 'react';
import { useLeague } from '../lib/LeagueContext';
import { castPrediction, fetchCounts, myPick } from '../lib/predictions';
import { supabase } from '../lib/supabase';

/** "Who wins?" buttons. Totals appear after you vote, or once the match starts. */
export default function Predict({ fixture, compact = false }) {
  const { teamById, resultByFixture } = useLeague();
  const [counts, setCounts] = useState(null);
  const [pick, setPick] = useState(() => myPick(fixture.id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const open = fixture.status === 'scheduled' && new Date(fixture.kickoff) > new Date();

  const load = useCallback(() => fetchCounts(fixture.id).then(setCounts), [fixture.id]);
  useEffect(() => {
    setPick(myPick(fixture.id));
    setCounts(null);
    setError('');
    // If the database isn't ready, the box simply doesn't appear.
    if (supabase) load().catch(() => {});
  }, [fixture.id, load]);

  if (!supabase || !counts) return null;
  const total = counts.home + counts.draw + counts.away;
  if (!open && !total) return null;

  const vote = async (choice) => {
    setBusy(true);
    setError('');
    try {
      await castPrediction(fixture.id, choice);
      setPick(choice);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const options = [
    ['home', teamById.get(fixture.home_team_id)],
    ['draw', null],
    ['away', teamById.get(fixture.away_team_id)],
  ];
  const result = fixture.status === 'completed' ? resultByFixture.get(fixture.id) : null;
  const outcome = result && (result.home_score > result.away_score ? 'home' : result.home_score < result.away_score ? 'away' : 'draw');
  const reveal = Boolean(pick) || !open;

  return (
    <div className={`predict${compact ? ' compact' : ''}`} role="group" aria-label={`Predict ${teamById.get(fixture.home_team_id)?.name} v ${teamById.get(fixture.away_team_id)?.name}`}>
      {!compact && <h3>{open ? 'Who wins?' : 'Fan predictions'}</h3>}
      <div className="predict-options">
        {options.map(([choice, team]) => {
          const label = choice === 'draw' ? 'Draw' : compact ? team?.short_name : team?.name;
          const share = total ? Math.round((counts[choice] / total) * 100) : 0;
          return (
            <button
              key={choice}
              type="button"
              disabled={!open || busy}
              aria-pressed={pick === choice}
              className={outcome === choice ? 'was-right' : undefined}
              onClick={() => vote(choice)}
            >
              {reveal && <span className="predict-fill" style={{ width: `${share}%` }} aria-hidden="true" />}
              <span>{label}</span>
              {reveal && <b>{share}%</b>}
            </button>
          );
        })}
      </div>
      {!compact && (
        <p className="predict-note">
          {total} {total === 1 ? 'prediction' : 'predictions'}
          {open && (pick ? '. You can change yours until kick-off.' : '. Pick one to see what others think.')}
          {outcome && pick && (pick === outcome ? '. You called it.' : '. Not this time.')}
        </p>
      )}
      {error && <p className="predict-note" role="alert">{error}</p>}
    </div>
  );
}
