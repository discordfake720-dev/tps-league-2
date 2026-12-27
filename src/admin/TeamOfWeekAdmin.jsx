import { useState } from 'react';
import Pitch from '../components/Pitch';
import { Empty } from '../components/State';
import { deleteRow, saveRow } from '../lib/api';
import { POSITIONS } from '../lib/format';
import { FORMATIONS, formationLines } from '../lib/formations';
import { useLeague } from '../lib/LeagueContext';
import { AdminHead, Confirm, FormModal, RowButton, useAction } from './ui';

function Picks({ formation, picks, onChange }) {
  const { data, teamById } = useLeague();
  const chosen = new Set(picks.filter(Boolean));
  const places = formationLines(formation).flat();
  return (
    <fieldset className="field wide">
      <legend>Players</legend>
      <div className="picks">
        {places.map(({ index, position }) => {
          const current = picks[index] ?? '';
          // Players in the natural position come first.
          const options = data.players
            .filter((p) => p.id === current || !chosen.has(p.id))
            .sort((a, b) => (b.position === position) - (a.position === position) || a.name.localeCompare(b.name));
          return (
            <label key={index} className="field">
              <span>{POSITIONS[position]}</span>
              <select
                value={current}
                onChange={(e) => onChange(places.map((_, i) => (i === index ? e.target.value || null : picks[i] ?? null)))}
              >
                <option value="">Choose a player</option>
                {options.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({teamById.get(p.team_id)?.short_name ?? 'Free'}, {p.position})</option>
                ))}
              </select>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function TeamOfWeekAdmin() {
  const { data, seasonFixtures } = useLeague();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const { run, busy, error } = useAction();

  const save = (v) =>
    run(async () => {
      const picks = formationLines(v.formation).flat().map(({ index }) => v.picks[index] ?? null);
      if (v.published && picks.some((p) => !p)) throw new Error('Fill every place before publishing, or save it as a draft.');
      await saveRow('team_of_week', {
        title: v.title.trim(), season: v.season, formation: v.formation, picks, published: v.published,
      }, editing.id);
    }, v.published ? 'Team of the Week published' : 'Draft saved');

  const blank = () => {
    const last = seasonFixtures.filter((f) => !f.competition_id && f.status === 'completed').reduce((n, f) => Math.max(n, f.matchday), 0);
    return {
      title: last ? `Matchday ${last}` : 'Week 1', season: data.settings.current_season,
      formation: data.team_of_week.at(-1)?.formation ?? '2-3-1', picks: [], published: false,
    };
  };

  return (
    <>
      <AdminHead title="Team of the Week" action="New selection" onAction={() => setEditing(blank())} />
      {!data.team_of_week.length && <Empty>No selections yet. Pick your first Team of the Week.</Empty>}
      {[...data.team_of_week].reverse().map((t) => (
        <section key={t.id} className="competition">
          <div className="admin-head">
            <h2>{t.title} {!t.published && <span className="draft">Hidden</span>}</h2>
            <div className="row-actions">
              <RowButton label={`Edit ${t.title}`} onClick={() => setEditing({ ...t, picks: [...t.picks] })}>Edit</RowButton>
              <RowButton label={`Delete ${t.title}`} danger onClick={() => setDeleting(t)}>Delete</RowButton>
            </div>
          </div>
          <Pitch team={t} />
        </section>
      ))}
      {editing && (
        <FormModal
          title={editing.id ? 'Edit selection' : 'New selection'}
          fields={[
            { name: 'title', label: 'Title', required: true, maxLength: 60 },
            { name: 'formation', label: 'Formation', type: 'select', options: FORMATIONS },
            { name: 'published', label: 'Show on the website', type: 'checkbox' },
          ]}
          initial={editing}
          submitLabel="Save selection"
          busy={busy}
          error={error}
          onSubmit={save}
          onClose={() => setEditing(null)}
        >
          {(values, change) => <Picks formation={values.formation} picks={values.picks} onChange={(p) => change('picks', p)} />}
        </FormModal>
      )}
      {deleting && (
        <Confirm
          title="Delete this selection?"
          message={deleting.title}
          confirmLabel="Delete selection"
          busy={busy}
          error={error}
          onConfirm={() => run(() => deleteRow('team_of_week', deleting.id), 'Selection deleted')}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
