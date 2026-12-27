import { useState } from 'react';
import { useLeague } from '../lib/LeagueContext';
import Pitch from './Pitch';

/** Published selections for the current season, newest first. */
export const useSelections = () => {
  const { data } = useLeague();
  return data.team_of_week
    .filter((t) => t.published && t.season === data.settings.current_season)
    .slice()
    .reverse();
};

export default function TeamOfWeek() {
  const list = useSelections();
  const [selected, setSelected] = useState(null);
  const current = list.find((t) => t.id === selected) ?? list[0];
  if (!current) return null;
  return (
    <div className="totw">
      <div className="totw-head">
        <h3>{current.title}</h3>
        {list.length > 1 && (
          <label className="field inline">
            <span>Choose a week</span>
            <select value={current.id} onChange={(e) => setSelected(e.target.value)}>
              {list.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </label>
        )}
      </div>
      <Pitch team={current} />
    </div>
  );
}
