import { Link } from 'react-router-dom';
import { formationLines, positionLabel } from '../lib/formations';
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
          {line.map(({ index, position }) => {
            const player = playerById.get(team.picks[index]);
            const detail = team.details?.[index];
            const rating = detail?.rating;
            return (
              <li key={index}>
                {player ? (
                  <Link to={`/players/${player.id}`}>
                    <span className="pitch-face">
                      <Avatar player={player} size={64} />
                      {rating != null && <b className="rating" aria-label={`Rating ${rating}`}>{Number(rating).toFixed(1)}</b>}
                    </span>
                    <strong>{player.name}</strong>
                    <small>
                      <em>{positionLabel(detail, position)}</em> {teamById.get(player.team_id)?.short_name ?? 'Free'}
                    </small>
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
