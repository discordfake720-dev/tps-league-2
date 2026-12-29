import { useState } from 'react';
import { FixtureList } from '../components/FixtureRow';
import { PageTitle } from '../components/SectionHead';
import { Empty } from '../components/State';
import { useLeague } from '../lib/LeagueContext';

const VIEWS = [
  ['all', 'All matches', () => true],
  ['results', 'Results', (f) => f.status === 'completed' || f.status === 'live'],
  ['upcoming', 'Upcoming', (f) => f.status === 'scheduled' || f.status === 'postponed'],
];

export default function Fixtures() {
  const { data, seasonFixtures, fixtureLabel } = useLeague();
  const [view, setView] = useState('all');
  const [team, setTeam] = useState('');

  const test = VIEWS.find(([key]) => key === view)[2];
  const list = seasonFixtures.filter((f) => test(f) && (!team || f.home_team_id === team || f.away_team_id === team));
  // Groups in date order; newest first when showing results.
  const groups = [...new Set((view === 'results' ? [...list].reverse() : list).map(fixtureLabel))];

  return (
    <>
      <PageTitle title="Fixtures & results">Kick-off times are shown in your local time.</PageTitle>
      <div className="wrap section">
        <div className="filters">
          <div className="tabs" role="group" aria-label="Show">
            {VIEWS.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}>{label}</button>
            ))}
          </div>
          <label className="field inline">
            <span>Team</span>
            <select value={team} onChange={(e) => setTeam(e.target.value)}>
              <option value="">All teams</option>
              {data.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
        </div>
        {!groups.length && <Empty>No matches match this filter.</Empty>}
        {groups.map((group) => (
          <section key={group} className="matchday">
            <h2>{group}</h2>
            <FixtureList predict fixtures={list.filter((f) => fixtureLabel(f) === group)} />
          </section>
        ))}
      </div>
    </>
  );
}
