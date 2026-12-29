import { useCallback, useEffect, useState } from 'react';
import { announce } from '../lib/api';
import { ANNOUNCE_KINDS, buildDraft } from '../lib/announce';
import { formatDate, formatDay, formatTime } from '../lib/format';
import { useLeague } from '../lib/LeagueContext';
import { AdminHead, Confirm, Field, useToast } from './ui';

const PAGES = [['/', 'Home'], ['/table', 'Table'], ['/fixtures', 'Fixtures & results'], ['/stats', 'Stats'], ['/transfers', 'Transfers'], ['/news', 'News'], ['/cups', 'Cup & playoffs']];

/** Rough picture of how Discord will show the message. */
function Preview({ values, siteUrl }) {
  const text = values.message.replace(/<t:(\d+):f>/g, (_, s) => {
    const iso = new Date(s * 1000).toISOString();
    return `${formatDay(iso)} ${formatTime(iso)}`;
  });
  return (
    <div className="discord-preview" aria-label="Preview">
      <p className="discord-from"><img src="/logo.png" alt="" width="20" height="20" />TPS Stars League</p>
      <strong>{values.title || 'Title'}</strong>
      <p className="discord-text">
        {text.split('**').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part)) }
      </p>
      <small>Updated: {ANNOUNCE_KINDS.find(([k]) => k === values.kind)?.[1]}</small>
      <span className="discord-button">Open the website</span>
      <small className="discord-link">{siteUrl}{values.path}</small>
    </div>
  );
}

export default function AnnounceAdmin() {
  const league = useLeague();
  const toast = useToast();
  const [status, setStatus] = useState(null);
  const [values, setValues] = useState(() => ({ kind: 'results', ...buildDraft('results', league), toChannel: true, toDms: true }));
  const [confirming, setConfirming] = useState(false);
  const [progress, setProgress] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      setStatus(await announce({ action: 'status' }));
    } catch (e) {
      setError(e.message);
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const change = (name, value) =>
    setValues((v) => (name === 'kind' ? { ...v, kind: value, ...buildDraft(value, league) } : { ...v, [name]: value }));

  const run = async (task) => {
    setBusy(true);
    setError('');
    try {
      await task();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
      setProgress('');
      await refresh();
    }
  };

  // DMs go out a few at a time, so keep asking until none are left.
  const deliver = async (start) => {
    let state = start;
    while (state.remaining > 0) {
      setProgress(`Sending DMs: ${state.sent + state.failed} of ${state.total}. Keep this page open.`);
      state = await announce({ action: 'send', id: start.id });
      if (state.stopped) throw new Error(`${state.stopped} (${state.sent} of ${state.total} sent)`);
    }
    toast(state.total ? `Sent ${state.sent} DMs${state.failed ? `, ${state.failed} could not be reached` : ''}` : 'Announcement sent');
  };

  const send = () =>
    run(async () => {
      const { kind, title, message, path, toChannel, toDms } = values;
      await deliver(await announce({ action: 'create', kind, title, message, path, toChannel: toChannel && status.hasChannel, toDms }));
    });

  const canChannel = Boolean(status?.hasChannel);
  const pages = PAGES.some(([p]) => p === values.path) ? PAGES : [...PAGES, [values.path, 'This news article']];
  const targets = [
    values.toChannel && canChannel && 'post it in your channel',
    values.toDms && `DM ${status?.subscribers ?? 0} members`,
  ].filter(Boolean).join(' and ');
  const ready = status && !status.missing.length && targets && values.title.trim() && values.message.trim();

  return (
    <>
      <AdminHead title="Announce" />
      {status?.missing.length > 0 && (
        <p className="form-error" role="alert">The bot isn’t set up yet. Add these secrets in Supabase: {status.missing.join(', ')}. See DISCORD-SETUP.md.</p>
      )}
      {status && !status.missing.length && (
        <div className="announce-signup">
          <p><strong>{status.subscribers}</strong> {status.subscribers === 1 ? 'member has' : 'members have'} turned on DMs.</p>
          <button type="button" className="button ghost" disabled={busy || !canChannel}
            onClick={() => run(async () => { await announce({ action: 'signup' }); toast('Sign-up message posted'); })}>
            Post the sign-up message
          </button>
        </div>
      )}

      <div className="announce">
        <form onSubmit={(e) => { e.preventDefault(); setConfirming(true); }}>
          <div className="form-grid">
            <Field field={{ name: 'kind', label: 'What was updated', type: 'select', options: ANNOUNCE_KINDS }} value={values.kind} onChange={change} />
            <Field field={{ name: 'path', label: 'Link goes to', type: 'select', options: pages }} value={values.path} onChange={change} />
            <Field field={{ name: 'title', label: 'Title', required: true, maxLength: 100, wide: true }} value={values.title} onChange={change} />
            <Field field={{ name: 'message', label: 'Message', type: 'textarea', required: true, maxLength: 1500, rows: 9, wide: true }} value={values.message} onChange={change} />
            <Field field={{ name: 'toChannel', label: 'Post in the announcement channel', type: 'checkbox', wide: true }} value={values.toChannel && canChannel} onChange={change} />
            <Field field={{ name: 'toDms', label: 'DM members who signed up', type: 'checkbox', wide: true }} value={values.toDms} onChange={change} />
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          {progress && <p role="status">{progress}</p>}
          <div className="form-actions">
            <button type="submit" className="button" disabled={busy || !ready}>{busy ? 'Sending…' : 'Send announcement'}</button>
          </div>
        </form>
        <Preview values={values} siteUrl={status?.siteUrl ?? ''} />
      </div>

      {status?.history.length > 0 && (
        <section>
          <h2>Sent before</h2>
          <ul className="announce-history">
            {status.history.map((a) => (
              <li key={a.id}>
                <span><strong>{a.title}</strong><small>{formatDate(a.created_at)}{a.in_channel && ', posted in channel'}, {a.sent} of {a.total} DMs{a.failed > 0 && `, ${a.failed} failed`}</small></span>
                {a.remaining > 0 && (
                  <button type="button" className="button small" disabled={busy} onClick={() => run(() => deliver(a))}>Continue ({a.remaining} left)</button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {confirming && (
        <Confirm
          title="Send this announcement?"
          message={`This will ${targets}. Messages can’t be unsent from here.`}
          confirmLabel="Send now"
          onConfirm={() => { send(); return true; }}
          onClose={() => setConfirming(false)}
        />
      )}
    </>
  );
}
