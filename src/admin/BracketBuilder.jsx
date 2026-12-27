import { bracketLetter } from '../lib/bracket';
import { useLeague } from '../lib/LeagueContext';

const MATCH_COUNTS = [1, 2, 4, 8];
export const emptyBracket = (matches = 2) => Array(matches * 2).fill(null);

/** Lets the admin choose who plays who in Bracket A, B, C ... */
export default function BracketBuilder({ draw, onChange, locked }) {
  const { data, standings } = useLeague();
  const teams = data.teams.filter((t) => t.active);
  const used = new Set(draw.flat().filter(Boolean));
  if (locked) return <p className="wide">Brackets are locked because matches have been scheduled.</p>;

  const setBracket = (index, list) => onChange(draw.map((b, i) => (i === index ? list : b)));
  const resize = (index, matches) =>
    setBracket(index, emptyBracket(matches).map((_, i) => draw[index][i] ?? null));

  const fillAtRandom = () => {
    const free = teams.filter((t) => !used.has(t.id)).map((t) => t.id);
    for (let i = free.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [free[i], free[j]] = [free[j], free[i]];
    }
    const next = draw.map((b) => [...b]);
    // Give every match one team before pairing anyone up.
    for (const side of [0, 1]) {
      for (const bracket of next) {
        for (let i = side; i < bracket.length; i += 2) bracket[i] ??= free.pop() ?? null;
      }
    }
    onChange(next);
  };

  // Seeded pairings from the table: 1 v 4 and 2 v 3, or 1 v 8, 4 v 5 ...
  const fromTable = (count) => {
    const order = count === 4 ? [1, 4, 2, 3] : [1, 8, 4, 5, 2, 7, 3, 6];
    onChange([order.map((s) => standings[s - 1].team.id)]);
  };

  return (
    <div className="builder wide">
      <div className="seed-tools">
        {[4, 8].filter((n) => standings.length >= n).map((n) => (
          <button key={n} type="button" className="button ghost small" onClick={() => fromTable(n)}>Use the top {n} in the table</button>
        ))}
        <button type="button" className="button ghost small" onClick={fillAtRandom}>Fill empty places at random</button>
        <button type="button" className="button ghost small" onClick={() => onChange(draw.map((b) => b.map(() => null)))}>Clear</button>
      </div>

      {draw.map((bracket, index) => {
        const name = `Bracket ${bracketLetter(index)}`;
        return (
          <fieldset key={index} className="builder-bracket">
            <legend>{name}</legend>
            <div className="builder-head">
              <label>
                Matches
                <select aria-label={`${name}: number of matches`} value={bracket.length / 2} onChange={(e) => resize(index, Number(e.target.value))}>
                  {MATCH_COUNTS.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              {draw.length > 1 && (
                <button type="button" className="button danger small" onClick={() => onChange(draw.filter((_, i) => i !== index))}>Remove {name}</button>
              )}
            </div>
            {Array.from({ length: bracket.length / 2 }, (_, match) => (
              <div className="builder-match" key={match}>
                {[0, 1].map((side) => {
                  const position = match * 2 + side;
                  const current = bracket[position] ?? '';
                  return [
                    side === 1 && <span key="v">v</span>,
                    <select
                      key={side}
                      aria-label={`${name}, match ${match + 1}, team ${side + 1}`}
                      value={current}
                      onChange={(e) => setBracket(index, bracket.map((t, i) => (i === position ? e.target.value || null : t)))}
                    >
                      <option value="">Empty (bye)</option>
                      {teams.filter((t) => t.id === current || !used.has(t.id)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>,
                  ];
                })}
              </div>
            ))}
          </fieldset>
        );
      })}

      {draw.length < 8 && (
        <button type="button" className="button ghost" onClick={() => onChange([...draw, emptyBracket()])}>
          Add Bracket {bracketLetter(draw.length)}
        </button>
      )}
    </div>
  );
}
