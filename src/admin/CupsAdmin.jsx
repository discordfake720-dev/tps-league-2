import { useState } from 'react';
import Bracket from '../components/Bracket';
import { Empty } from '../components/State';
import { deleteRow, saveRow } from '../lib/api';
import { drawOf, tieLabel } from '../lib/bracket';
import { toLocalInput } from '../lib/format';
import { useLeague } from '../lib/LeagueContext';
import BracketBuilder, { emptyBracket } from './BracketBuilder';
import { AdminHead, Confirm, FormModal, RowButton, useAction } from './ui';

const TYPES = [['cup', 'Cup'], ['playoff', 'Playoffs']];

export default function CupsAdmin() {
  const { data, teamById } = useLeague();
  const [editing, setEditing] = useState(null);
  const [scheduling, setScheduling] = useState(null); // { competition, tie }
  const [deleting, setDeleting] = useState(null);
  const { run, busy, error } = useAction();
  const hasMatches = (id) => data.fixtures.some((f) => f.competition_id === id);

  const save = (v) =>
    run(async () => {
      const values = { name: v.name.trim(), type: v.type, published: v.published, finals: v.finals && v.draw.length > 1 };
      if (!editing.id || !hasMatches(editing.id)) {
        if (v.draw.flat().filter(Boolean).length < 2) throw new Error('Choose at least two teams.');
        const empty = v.draw.findIndex((b) => b.some((t, i) => i % 2 === 0 && !t && !b[i + 1]));
        if (empty >= 0) throw new Error(`Bracket ${String.fromCharCode(65 + empty)} has a match with no teams. Fill it or choose fewer matches.`);
        Object.assign(values, { draw: v.draw, season: v.season.trim() });
      }
      await saveRow('competitions', values, editing.id);
    }, 'Competition saved');

  const schedule = (v) =>
    run(async () => {
      const { competition, tie } = scheduling;
      const [home, away] = tie.teams;
      await saveRow('fixtures', {
        competition_id: competition.id, bracket: tie.bracket, round: tie.round, slot: tie.slot, matchday: tie.round,
        season: competition.season, home_team_id: home, away_team_id: away,
        kickoff: new Date(v.kickoff).toISOString(),
        venue: v.venue.trim() || teamById.get(home)?.stadium || null,
      });
    }, 'Match scheduled. Enter its score under Fixtures & results.');

  const blank = () => ({ name: `${data.settings.season_label} Cup`, type: 'cup', season: data.settings.current_season, draw: [emptyBracket()], finals: false, published: false });

  return (
    <>
      <AdminHead title="Cup & playoffs" action="New competition" onAction={() => setEditing(blank())} />
      <p>A competition stays hidden from the website until you publish it. Winners move to the next round automatically.</p>
      {!data.competitions.length && <Empty>No cup or playoffs yet. Create one when you are ready.</Empty>}
      {[...data.competitions].reverse().map((c) => (
        <section key={c.id} className="competition">
          <div className="admin-head">
            <h2>{c.name} {!c.published && <span className="draft">Hidden</span>}</h2>
            <div className="row-actions">
              <RowButton label={`Edit ${c.name}`} onClick={() => setEditing({ ...c, draw: drawOf(c), finals: c.finals ?? false })}>Edit</RowButton>
              <RowButton label={`Delete ${c.name}`} danger onClick={() => setDeleting(c)}>Delete</RowButton>
            </div>
          </div>
          <Bracket
            competition={c}
            action={(tie) =>
              !tie.fixture && !tie.bye && tie.teams[0] && tie.teams[1] && (
                <button type="button" className="button small" onClick={() => setScheduling({ competition: c, tie })}>Schedule match</button>
              )
            }
          />
        </section>
      ))}

      {editing && (
        <FormModal
          title={editing.id ? 'Edit competition' : 'New competition'}
          fields={[
            { name: 'name', label: 'Name', required: true, maxLength: 60 },
            { name: 'type', label: 'Type', type: 'select', options: TYPES },
            ...(editing.id && hasMatches(editing.id) ? [] : [{ name: 'season', label: 'Season', required: true }]),
            { name: 'published', label: 'Show on the website', type: 'checkbox' },
          ]}
          initial={editing}
          submitLabel="Save competition"
          busy={busy}
          error={error}
          onSubmit={save}
          onClose={() => setEditing(null)}
        >
          {(values, change) => (
            <>
              <BracketBuilder draw={values.draw} locked={Boolean(editing.id && hasMatches(editing.id))} onChange={(d) => change('draw', d)} />
              {values.draw.length > 1 && (
                <label className="check wide">
                  <input type="checkbox" checked={values.finals} onChange={(e) => change('finals', e.target.checked)} />
                  Bracket winners play each other in a finals stage
                </label>
              )}
            </>
          )}
        </FormModal>
      )}
      {scheduling && (
        <FormModal
          title={`${tieLabel(scheduling.competition, scheduling.tie.bracket, scheduling.tie.round)}: ${scheduling.tie.teams.map((id) => teamById.get(id)?.name).join(' v ')}`}
          fields={[
            { name: 'kickoff', label: 'Date and kick-off (your time)', type: 'datetime-local', required: true },
            { name: 'venue', label: 'Venue (blank uses the home ground)' },
          ]}
          initial={{ kickoff: toLocalInput(''), venue: '' }}
          submitLabel="Schedule match"
          busy={busy}
          error={error}
          onSubmit={schedule}
          onClose={() => setScheduling(null)}
        />
      )}
      {deleting && (
        <Confirm
          title={`Delete ${deleting.name}?`}
          message="Its matches, scores and the player statistics from them are removed too."
          confirmLabel="Delete competition"
          busy={busy}
          error={error}
          onConfirm={() => run(() => deleteRow('competitions', deleting.id), 'Competition deleted')}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
