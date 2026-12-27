import { Link } from 'react-router-dom';
import { formationLines } from '../lib/formations';
import { useLeague } from '../lib/LeagueContext';
import Avatar from './Avatar';

/** Team of the Week on a pitch, attack at the top. */
export default function Pitch({ team }) {
  const { playerById, teamById } = useLeague();
  return (
    <div className="pitch-board" role="group" aria-label={`Team of the Week, ${team.title}`}>
      <span className="pitch-markings" aria-hidden="true" />
      {[...formationLines(team.formation)].reverse().map((line) => (
        <ul key={line[0].index}>
          {line.map(({ index }) => {
            const player = playerById.get(team.picks[index]);
            return (
              <li key={index}>
                {player ? (
                  <Link to={`/players/${player.id}`}>
                    <Avatar player={player} size={64} />
                    <strong>{player.name}</strong>
                    <small>{teamById.get(player.team_id)?.short_name ?? 'Free'}</small>
                  </Link>
                ) : (
                  <span className="pitch-empty"><Avatar size={64} /><small>Empty</small></span>
                )}
              </li>
            );
          })}
        </ul>
      ))}
    </div>
  );
}
