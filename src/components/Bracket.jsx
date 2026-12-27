import { Link } from 'react-router-dom';
import { bracketLetter, buildCompetition, roundName } from '../lib/bracket';
import { formatDay, formatTime } from '../lib/format';
import { useLeague } from '../lib/LeagueContext';
import Crest from './Crest';

function Side({ tie, index }) {
  const { teamById } = useLeague();
  const id = tie.teams[index];
  const team = teamById.get(id);
  const goals = tie.result?.[index ? 'away_score' : 'home_score'];
  const pens = tie.result?.[index ? 'away_pens' : 'home_pens'];
  const state = tie.winner && team ? (tie.winner === id ? ' won' : ' lost') : '';
  return (
    <span className={`bracket-side${state}`}>
      {team ? <Crest team={team} size={26} /> : <span className="bracket-blank" />}
      <span>{team?.name ?? (tie.bye ? 'Bye' : 'To be decided')}</span>
      <b>{goals ?? ''}{pens != null && <small> ({pens})</small>}</b>
    </span>
  );
}

function Tie({ tie, action }) {
  const body = (
    <>
      <Side tie={tie} index={0} />
      <Side tie={tie} index={1} />
      <span className="bracket-when">
        {tie.bye ? 'Goes straight through'
          : !tie.fixture ? 'Date to be set'
          : tie.fixture.status === 'completed' ? (tie.result?.home_pens != null ? 'Decided on penalties' : 'Full time')
          : `${formatDay(tie.fixture.kickoff)}, ${formatTime(tie.fixture.kickoff)}`}
      </span>
    </>
  );
  if (tie.fixture && !action) return <Link to={`/match/${tie.fixture.id}`} className="bracket-tie">{body}</Link>;
  return <div className="bracket-tie">{body}{action?.(tie)}</div>;
}

/** One knockout tree: a column per round, then whoever wins it. */
function Tree({ tree, label, winnerTitle, action }) {
  const { teamById } = useLeague();
  const winner = teamById.get(tree.champion);
  return (
    <div className="bracket" tabIndex={0} role="group" aria-label={label}>
      {tree.rounds.map((ties, i) => (
        <section className="bracket-round" key={i}>
          <h3>{roundName(i + 1, tree.rounds.length)}{ties.length > 1 ? 's' : ''}</h3>
          <ul>
            {ties.map((tie) => <li key={tie.slot}><Tie tie={tie} action={action} /></li>)}
          </ul>
        </section>
      ))}
      <section className="bracket-round champion">
        <h3>{winnerTitle}</h3>
        <div className="champion-box">
          {winner ? <><Crest team={winner} size={96} /><Link to={`/teams/${winner.id}`}>{winner.name}</Link></> : <span>Still to be won</span>}
        </div>
      </section>
    </div>
  );
}

/** `action(tie)` lets the dashboard put a button under each match. */
export default function Bracket({ competition, action }) {
  const { data } = useLeague();
  const { brackets, finals } = buildCompetition(competition, data.fixtures, data.results);

  if (brackets.length === 1) {
    return <Tree tree={brackets[0]} label={`${competition.name} bracket`} winnerTitle="Champions" action={action} />;
  }
  return (
    <div className="bracket-set">
      {brackets.map((tree) => {
        const name = `Bracket ${bracketLetter(tree.bracket)}`;
        return (
          <section key={tree.bracket}>
            <h2>{name}</h2>
            <Tree tree={tree} label={`${competition.name}, ${name}`} winnerTitle={`${name} winners`} action={action} />
          </section>
        );
      })}
      {finals && (
        <section>
          <h2>Finals</h2>
          <Tree tree={finals} label={`${competition.name} finals`} winnerTitle="Champions" action={action} />
        </section>
      )}
    </div>
  );
}
