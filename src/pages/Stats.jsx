import { BOARDS, Board } from '../components/Leaders';
import { PageTitle } from '../components/SectionHead';
import TeamOfWeek, { useSelections } from '../components/TeamOfWeek';
import { useLeague } from '../lib/LeagueContext';

export default function Stats() {
  const { data } = useLeague();
  const selections = useSelections();
  return (
    <>
      <PageTitle title="Player stats">
        {data.settings.season_label}, league, cup and playoff matches. Goalkeepers and defenders have separate clean sheet tables.
      </PageTitle>
      {selections.length > 0 && (
        <section className="wrap section">
          <h2>Team of the Week</h2>
          <TeamOfWeek />
        </section>
      )}
      <div className="wrap section board-grid">
        {BOARDS.map(([key, label]) => (
          <section className="leaders" key={key}>
            <h2>{label}</h2>
            <Board stat={key} limit={10} />
          </section>
        ))}
      </div>
    </>
  );
}
