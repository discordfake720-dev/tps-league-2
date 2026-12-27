import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLeague } from '../lib/LeagueContext';
import Avatar from './Avatar';
import { Empty } from './State';

export const BOARDS = [
  ['goals', 'Top scorers', 'goals'],
  ['assists', 'Most assists', 'assists'],
  ['cleanSheets', 'Clean sheets', 'clean sheets'],
  ['motm', 'Man of the Match', 'awards'],
];

export function Board({ stat, limit = 5 }) {
  const { data, playerStats, teamById } = useLeague();
  const noun = BOARDS.find(([key]) => key === stat)[2];
  const top = data.players
    .map((p) => ({ ...p, value: playerStats.get(p.id)?.[stat] ?? 0 }))
    .filter((p) => p.value > 0)
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
    .slice(0, limit);
  const [first, ...rest] = top;
  if (!first) return <Empty>No {noun} recorded yet.</Empty>;

  return (
    <>
      <Link to={`/players/${first.id}`} className="leader-first">
        <Avatar player={first} size={96} />
        <span className="leader-name">
          <strong>{first.name}</strong>
          {teamById.get(first.team_id)?.name ?? 'Free agent'}
        </span>
        <span className="leader-value">{first.value}</span>
      </Link>
      <ol start="2">
        {rest.map((p, i) => (
          <li key={p.id}>
            <span>{i + 2}</span>
            <Avatar player={p} />
            <Link to={`/players/${p.id}`}>{p.name}</Link>
            <small>{teamById.get(p.team_id)?.short_name}</small>
            <b>{p.value}</b>
          </li>
        ))}
      </ol>
    </>
  );
}

export default function Leaders() {
  const [stat, setStat] = useState('goals');
  return (
    <div className="leaders">
      <div className="tabs grid" role="group" aria-label="Leaderboard">
        {BOARDS.map(([key, label]) => (
          <button key={key} type="button" aria-pressed={stat === key} onClick={() => setStat(key)}>{label}</button>
        ))}
      </div>
      <Board stat={stat} />
    </div>
  );
}
