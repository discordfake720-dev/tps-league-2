import { useState } from 'react';
import Bracket from '../components/Bracket';
import { PageTitle } from '../components/SectionHead';
import { Empty } from '../components/State';
import { useLeague } from '../lib/LeagueContext';

export default function Cups() {
  const { publishedCompetitions } = useLeague();
  // Newest first.
  const list = [...publishedCompetitions].reverse();
  const [selected, setSelected] = useState(null);
  const current = list.find((c) => c.id === selected) ?? list[0];

  return (
    <>
      <PageTitle title="Cup and playoffs">Knockout football: lose once and you are out.</PageTitle>
      <div className="wrap section">
        {!current ? <Empty>No cup or playoff has been announced yet.</Empty> : (
          <>
            {list.length > 1 && (
              <div className="filters">
                <div className="tabs" role="group" aria-label="Competition">
                  {list.map((c) => (
                    <button key={c.id} type="button" aria-pressed={c.id === current.id} onClick={() => setSelected(c.id)}>{c.name}</button>
                  ))}
                </div>
              </div>
            )}
            <h2>{current.name}</h2>
            <Bracket competition={current} />
          </>
        )}
      </div>
    </>
  );
}
