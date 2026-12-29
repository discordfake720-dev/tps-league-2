import { Link, useParams } from 'react-router-dom';
import Avatar from '../components/Avatar';
import Video from '../components/Video';
import Predict from '../components/Predict';
import Crest from '../components/Crest';
import { FixtureList } from '../components/FixtureRow';
import { formatDate, formatTime, STATUSES } from '../lib/format';
import { useLeague } from '../lib/LeagueContext';
import NotFound from './NotFound';

export default function Match() {
  const { id } = useParams();
  const { data, teamById, playerById, resultByFixture, publishedNews, fixtureLabel } = useLeague();
  const fixture = data.fixtures.find((f) => f.id === id);
  if (!fixture) return <NotFound />;

  const result = resultByFixture.get(fixture.id);
  const report = publishedNews.find((n) => n.fixture_id === fixture.id);
  const sides = [fixture.home_team_id, fixture.away_team_id].map((teamId) => ({
    team: teamById.get(teamId),
    lineup: data.stats
      .filter((s) => s.fixture_id === id && s.team_id === teamId)
      .map((s) => ({ ...s, player: playerById.get(s.player_id) }))
      .filter((s) => s.player)
      .sort((a, b) => a.player.shirt_number - b.player.shirt_number),
  }));

  const star = playerById.get(result?.motm_player_id);
  const meetings = data.fixtures
    .filter((f) => f.id !== fixture.id && f.status === 'completed'
      && [f.home_team_id, f.away_team_id].includes(fixture.home_team_id)
      && [f.home_team_id, f.away_team_id].includes(fixture.away_team_id))
    .sort((a, b) => new Date(b.kickoff) - new Date(a.kickoff))
    .slice(0, 5);

  return (
    <>
      <header className="page-title match-head inverted">
        <div className="wrap">
          <p>{fixtureLabel(fixture)}, {formatDate(fixture.kickoff)}</p>
          <h1 className="versus">
            <Link to={`/teams/${fixture.home_team_id}`}><Crest team={sides[0].team} size={104} /><strong>{sides[0].team?.name}</strong></Link>
            <span className="versus-time">
              <b>{result ? `${result.home_score} : ${result.away_score}` : formatTime(fixture.kickoff)}</b>
              {STATUSES[fixture.status]}
              {result?.home_pens != null && <span>Penalties {result.home_pens} : {result.away_pens}</span>}
            </span>
            <Link to={`/teams/${fixture.away_team_id}`}><Crest team={sides[1].team} size={104} /><strong>{sides[1].team?.name}</strong></Link>
          </h1>
          <p>{fixture.venue}</p>
        </div>
      </header>
      <div className="wrap section">
        <Predict key={fixture.id} fixture={fixture} />
        <Video url={fixture.video_url} title={`Highlights: ${sides[0].team?.name} v ${sides[1].team?.name}`} />
        {star && (
          <Link to={`/players/${star.id}`} className="motm">
            <Avatar player={star} size={96} />
            <span>
              Man of the Match
              <strong>{star.name}</strong>
            </span>
          </Link>
        )}
        {result?.report && <p className="prose">{result.report}</p>}
        {report && <p><Link to={`/news/${report.id}`} className="button ghost">Read the match report</Link></p>}
        {sides.some((s) => s.lineup.length) && (
          <div className="split">
            {sides.map(({ team, lineup }) => (
              <section key={team.id}>
                <h2>{team.name}</h2>
                <ul className="lineup">
                  {lineup.map((s) => (
                    <li key={s.player_id}>
                      <span className="number">{s.player.shirt_number}</span>
                      <Link to={`/players/${s.player_id}`} className="team-link"><Avatar player={s.player} size={32} />{s.player.name}</Link>
                      <span className="contrib">
                        {s.goals > 0 && `${s.goals} ${s.goals === 1 ? 'goal' : 'goals'}`}
                        {s.goals > 0 && s.assists > 0 && ', '}
                        {s.assists > 0 && `${s.assists} ${s.assists === 1 ? 'assist' : 'assists'}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
        {meetings.length > 0 && (
          <>
            <h2>Previous meetings</h2>
            <FixtureList fixtures={meetings} />
          </>
        )}
      </div>
    </>
  );
}
