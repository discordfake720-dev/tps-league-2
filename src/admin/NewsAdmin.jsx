import { useState } from 'react';
import { deleteRow, removeImage, saveWithImage } from '../lib/api';
import { formatDate, formatDay, NEWS_CATEGORIES } from '../lib/format';
import { cleanVideoUrl } from '../lib/video';
import { useLeague } from '../lib/LeagueContext';
import ImagePicker from './ImagePicker';
import { AdminHead, AdminTable, Confirm, FormModal, RowButton, useAction } from './ui';

const BLANK = { title: '', category: 'announcement', excerpt: '', body: '', fixture_id: '', published: false, image_url: null, file: null, video_url: '' };

export default function NewsAdmin() {
  const { data, recent, teamById } = useLeague();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const { run, busy, error } = useAction();

  const matches = recent.map((f) => [f.id, `${formatDay(f.kickoff)}: ${teamById.get(f.home_team_id)?.name} v ${teamById.get(f.away_team_id)?.name}`]);
  // Keep a linked match from an earlier season selectable.
  if (editing?.fixture_id && !matches.some(([id]) => id === editing.fixture_id)) matches.push([editing.fixture_id, 'Linked match']);

  const fields = [
    { name: 'title', label: 'Headline', required: true, maxLength: 140, wide: true },
    { name: 'category', label: 'Category', type: 'select', options: Object.entries(NEWS_CATEGORIES) },
    { name: 'fixture_id', label: 'Linked match (optional)', type: 'select', options: [['', 'None'], ...matches] },
    { name: 'excerpt', label: 'Summary shown on cards', required: true, maxLength: 220, wide: true },
    { name: 'body', label: 'Article (leave a blank line between paragraphs)', type: 'textarea', required: true, wide: true, rows: 10 },
    { name: 'video_url', label: 'Video (YouTube link, optional)', type: 'url', wide: true },
    { name: 'published', label: 'Publish to the website', type: 'checkbox', wide: true },
  ];

  const save = (v) =>
    run(async () => {
      const values = {
        title: v.title.trim(), category: v.category, excerpt: v.excerpt.trim(), body: v.body.trim(),
        fixture_id: v.fixture_id || null, published: v.published, video_url: cleanVideoUrl(v.video_url),
      };
      // Only send the column when it matters, so text-only articles never depend on it.
      if (v.file || v.image_url !== (editing.image_url ?? null)) values.image_url = v.image_url;
      // Date the article from when it first goes live.
      if (v.published && !editing.published) values.published_at = new Date().toISOString();
      const previousUrl = v.file || v.image_url !== editing.image_url ? editing.image_url : null;
      await saveWithImage({ kind: 'news', table: 'news', values, column: 'image_url', file: v.file, id: editing.id, previousUrl });
    }, v.published ? 'Article published' : 'Draft saved');

  return (
    <>
      <AdminHead title="News" action="Write article" onAction={() => setEditing(BLANK)} />
      <AdminTable
        rows={data.news}
        empty="No articles yet."
        columns={[
          ['Headline', (n) => (
            <span className="team-link">
              {n.image_url && <img className="thumb" src={n.image_url} alt="" />}
              {n.title}
            </span>
          )],
          ['Category', (n) => NEWS_CATEGORIES[n.category]],
          ['Status', (n) => (n.published ? `Published ${formatDate(n.published_at)}` : <span className="draft">Draft</span>)],
        ]}
        actions={(n) => (
          <>
            <RowButton label={`Edit ${n.title}`} onClick={() => setEditing({ ...n, fixture_id: n.fixture_id ?? '', image_url: n.image_url ?? null, file: null, video_url: n.video_url ?? '' })}>Edit</RowButton>
            <RowButton label={`Delete ${n.title}`} danger onClick={() => setDeleting(n)}>Delete</RowButton>
          </>
        )}
      />
      {editing && (
        <FormModal
          title={editing.id ? 'Edit article' : 'Write article'}
          fields={fields}
          initial={editing}
          submitLabel="Save article"
          busy={busy}
          error={error}
          onSubmit={save}
          onClose={() => setEditing(null)}
        >
          {(values, change) => (
            <ImagePicker
              label="Article image"
              hint="Optional. A wide picture works best; it appears on news cards and above the article."
              shape="wide-shot"
              file={values.file}
              currentUrl={values.image_url}
              fallback={<span>No image</span>}
              onFile={(file) => change('file', file)}
              onRemove={() => { change('file', null); change('image_url', null); }}
            />
          )}
        </FormModal>
      )}
      {deleting && (
        <Confirm
          title="Delete article?"
          message={deleting.title}
          confirmLabel="Delete article"
          busy={busy}
          error={error}
          onConfirm={() => run(async () => { await deleteRow('news', deleting.id); await removeImage(deleting.image_url); }, 'Article deleted')}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
