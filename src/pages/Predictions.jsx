import { Link } from 'react-router-dom';
import Crest from '../components/Crest';
import Predict from '../components/Predict';
import { PageTitle } from '../components/SectionHead';
import { Empty } from '../components/State';
import { formatDay, formatTime } from '../lib/format';
import { useLeague } from '../lib/LeagueContext';

function Card({ fixture }) {
  const { teamById, resultByFixture, fixtureLabel } = useLeague();
  const result = fixture.status === 'completed' ? resultByFixture.get(fixture.id) : null;
  const home = teamById.get(fixture.home_team_id);
  const away = teamById.get(fixture.away_team_id);
  return (
    <li className="predict-card">
      <Link to={`/match/${fixture.id}`} className="predict-match">
        <span>{fixtureLabel(fixture)}, {formatDay(fixture.kickoff)}</span>
        <strong>
          <Crest team={home} size={40} />
          {result ? `${result.home_score} : ${result.away_score}` : formatTime(fixture.kickoff)}
          <Crest team={away} size={40} />
        </strong>
        <span>{home?.name} v {away?.name}</span>
      </Link>
      <Predict fixture={fixture} compact />
    </li>
  );
}

export default function Predictions() {
  const { seasonFixtures } = useLeague();
  const now = new Date();
  const open = seasonFixtures
    .filter((f) => f.status === 'scheduled' && new Date(f.kickoff) > now)
    .sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));
  const played = seasonFixtures
    .filter((f) => f.status === 'completed')
    .sort((a, b) => new Date(b.kickoff) - new Date(a.kickoff))
    .slice(0, 12);

  return (
    <>
      <PageTitle title="Predictions">Pick a winner before kick-off and see what everyone else thinks.</PageTitle>
      <section className="wrap section">
        <h2>Open now</h2>
        {!open.length && <Empty>No matches are open for predictions yet. Check back when new fixtures are up.</Empty>}
        <ul className="predict-grid">{open.map((f) => <Card key={f.id} fixture={f} />)}</ul>
      </section>
      {/* Finished matches only show a bar if somebody voted on them. */}
      {played.length > 0 && (
        <section className="wrap section predict-played">
          <h2>How the fans did</h2>
          <ul className="predict-grid">{played.map((f) => <Card key={f.id} fixture={f} />)}</ul>
        </section>
      )}
    </>
  );
}
