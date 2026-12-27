import { PageTitle } from '../components/SectionHead';
import StandingsTable from '../components/StandingsTable';
import { useLeague } from '../lib/LeagueContext';

export default function Table() {
  const { data, standings, publishedCompetitions } = useLeague();
  const playoff = publishedCompetitions.some((c) => c.type === 'playoff' && c.season === data.settings.current_season);
  const places = playoff ? data.settings.playoff_places : 0;
  const s = data.settings;
  return (
    <>
      <PageTitle title="League table">{s.season_label}, {s.current_season}</PageTitle>
      <div className="wrap section">
        <StandingsTable rows={standings} qualify={places} />
        {places > 0 && places < standings.length && <p className="footnote">The thick line marks the top {places}: the playoff places.</p>}
        <p className="footnote">
          {s.points_win} points for a win, {s.points_draw} for a draw. Teams level on points are ranked by goal difference, then goals scored, then name.
        </p>
      </div>
    </>
  );
}
