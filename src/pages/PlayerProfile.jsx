import { Link, useParams } from 'react-router-dom';
import Avatar from '../components/Avatar';
import PlayerCard from '../components/PlayerCard';
import Crest from '../components/Crest';
import TransferList from '../components/TransferList';
import { POSITIONS } from '../lib/format';
import { useLeague } from '../lib/LeagueContext';
import { NO_STATS } from '../lib/standings';
import NotFound from './NotFound';

export default function PlayerProfile() {
  const { id } = useParams();
  const { data, playerById, teamById, playerStats, resultByFixture, recent, fixtureLabel } = useLeague();
  const player = playerById.get(id);
  if (!player) return <NotFound />;

  const team = teamById.get(player.team_id);
  const s = playerStats.get(id) ?? NO_STATS;
  const moves = data.transfers.filter((t) => t.player_id === id);
  const lines = new Map(data.stats.filter((x) => x.player_id === id).map((x) => [x.fixture_id, x]));
  const log = recent.filter((f) => f.status === 'completed' && lines.has(f.id)).slice(0, 8);

  return (
    <>
      <header className="page-title profile-head inverted">
        <div className="wrap">
          {player.photo_url ? (
            <span className="photo"><Avatar player={player} size={200} /></span>
          ) : (
            <span className="shirt" aria-hidden="true">{player.shirt_number ?? '-'}</span>
          )}
          <div>
            <h1>{player.name}</h1>
            <p>{POSITIONS[player.position]}{player.nationality ? `, ${player.nationality}` : ''}</p>
            {team ? (
              <Link to={`/teams/${team.id}`} className="team-link"><Crest team={team} size={28} />{team.name}</Link>
            ) : <p>Free agent</p>}
          </div>
        </div>
      </header>
      <div className="wrap section player-layout">
        <PlayerCard player={player} />
        <div>
        <dl className="facts">
          <div><dt>Appearances</dt><dd>{s.appearances}</dd></div>
          <div><dt>Goals</dt><dd>{s.goals}</dd></div>
          <div><dt>Assists</dt><dd>{s.assists}</dd></div>
          {(player.position === 'GK' || player.position === 'DF') && <div><dt>Clean sheets</dt><dd>{s.cleanSheets}</dd></div>}
          <div><dt>Man of the Match</dt><dd>{s.motm}</dd></div>
        </dl>
        {log.length > 0 && (
          <>
            <h2>Recent matches</h2>
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col" className="left">Match</th>
                    <th scope="col">Score</th>
                    <th scope="col">Goals</th>
                    <th scope="col">Assists</th>
                  </tr>
                </thead>
                <tbody>
                  {log.map((f) => {
                    const line = lines.get(f.id);
                    const result = resultByFixture.get(f.id);
                    const opponent = teamById.get(line.team_id === f.home_team_id ? f.away_team_id : f.home_team_id);
                    return (
                      <tr key={f.id}>
                        <th scope="row" className="left">
                          <Link to={`/match/${f.id}`}>Against {opponent?.name}</Link>
                          <small className="sub">{fixtureLabel(f)}{result?.motm_player_id === id ? ', Man of the Match' : ''}</small>
                        </th>
                        <td>{result ? `${result.home_score} - ${result.away_score}` : ''}</td>
                        <td>{line.goals}</td>
                        <td>{line.assists}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
        {moves.length > 0 && (
          <>
            <h2>Transfer history</h2>
            <TransferList transfers={moves} />
          </>
        )}
        </div>
      </div>
    </>
  );
}
