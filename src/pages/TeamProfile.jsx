import { Link, useParams } from 'react-router-dom';
import Avatar from '../components/Avatar';
import Crest from '../components/Crest';
import { FixtureList } from '../components/FixtureRow';
import SquadTable from '../components/SquadTable';
import { Empty } from '../components/State';
import { useLeague } from '../lib/LeagueContext';
import NotFound from './NotFound';

const ORDER = ['GK', 'DF', 'MF', 'FW'];

export default function TeamProfile() {
  const { id } = useParams();
  const { data, teamById, standings, recent, upcoming, playerStats } = useLeague();
  const team = teamById.get(id);
  if (!team) return <NotFound />;

  const row = standings.find((r) => r.team.id === id);
  const involves = (f) => f.home_team_id === id || f.away_team_id === id;
  const squad = data.players
    .filter((p) => p.team_id === id)
    .sort((a, b) => ORDER.indexOf(a.position) - ORDER.indexOf(b.position) || a.shirt_number - b.shirt_number);
  const best = (key) => squad
    .map((p) => ({ ...p, value: playerStats.get(p.id)?.[key] ?? 0 }))
    .filter((p) => p.value > 0)
    .sort((a, b) => b.value - a.value)[0];
  const stars = [['Top scorer', best('goals'), 'goals'], ['Most assists', best('assists'), 'assists']].filter(([, p]) => p);
  const matches = [...recent.filter(involves).slice(0, 3).reverse(), ...upcoming.filter(involves).slice(0, 3)];

  return (
    <>
      <header className="page-title profile-head inverted">
        <div className="wrap">
          <Crest team={team} size={160} />
          <div>
            <h1>{team.name}</h1>
            <p>{team.about}</p>
          </div>
        </div>
      </header>
      <div className="wrap section">
        <dl className="facts">
          <div><dt>Manager</dt><dd>{team.manager_name || 'To be announced'}</dd></div>
          <div><dt>Home ground</dt><dd>{team.stadium || 'To be announced'}</dd></div>
          {team.founded && <div><dt>Founded</dt><dd>{team.founded}</dd></div>}
          {row && <div><dt>League position</dt><dd>{row.position}</dd></div>}
          {row && <div><dt>Points</dt><dd>{row.points}</dd></div>}
        </dl>
        {row?.played > 0 && (
          <dl className="facts">
            <div><dt>Record (won, drawn, lost)</dt><dd>{row.won} {row.drawn} {row.lost}</dd></div>
            <div><dt>Goals for and against</dt><dd>{row.gf} : {row.ga}</dd></div>
            <div>
              <dt>Recent form</dt>
              <dd className="form">{row.form.map((o, i) => <span key={i} className={`form-${o}`}>{o}</span>)}</dd>
            </div>
          </dl>
        )}
        {stars.length > 0 && (
          <div className="star-row">
            {stars.map(([label, p, noun]) => (
              <Link key={label} to={`/players/${p.id}`} className="motm">
                <Avatar player={p} size={80} />
                <span>{label}<strong>{p.name}</strong>{p.value} {noun}</span>
              </Link>
            ))}
          </div>
        )}
        <h2>Squad</h2>
        {squad.length ? <SquadTable players={squad} /> : <Empty>No players registered for this team yet.</Empty>}
        <h2>Matches</h2>
        {matches.length ? <FixtureList fixtures={matches} /> : <Empty>No matches scheduled for this team.</Empty>}
      </div>
    </>
  );
}
