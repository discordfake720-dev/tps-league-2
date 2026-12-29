import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { buildMessage, createHandler as announceHandler } from '../supabase/functions/announce/handler.js';
import { createHandler as buttonHandler } from '../supabase/functions/discord-interactions/handler.js';

const env = { DISCORD_BOT_TOKEN: 't', SITE_URL: 'https://site.test/', DISCORD_CHANNEL_ID: '1' };

function fakeDb({ role = 'admin', pending = [] } = {}) {
  const state = { pending: [...pending], sent: 0, failed: 0, removed: [] };
  return {
    state,
    auth: { getUser: async () => ({ data: { user: { id: 'u' } } }) },
    from: (table) => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: table === 'users' ? { role } : { id: 'a', kind: 'news', title: 'T', message: 'M', path: '/' } }) }) }),
      delete: () => ({ eq: async (_, id) => { state.removed.push(id); return {}; } }),
    }),
    rpc: async (name, args) => {
      if (name === 'claim_announcement_batch') return { data: state.pending.splice(0, args.p_size) };
      state.sent += args.p_sent;
      state.failed += args.p_failed;
      state.pending.unshift(...args.p_release);
      return { data: { sent: state.sent, failed: state.failed, total: pending.length, pending: state.pending } };
    },
  };
}
const call = (handler, body) =>
  handler(new Request('http://x', { method: 'POST', headers: { Authorization: 'Bearer x' }, body: JSON.stringify(body) }));
const answer = (status, body) => new Response(JSON.stringify(body), { status });

test('message links to the website, never pings, and DMs can be stopped', () => {
  const m = buildMessage({ kind: 'fixtures', title: 'T', message: 'M', path: '/fixtures' }, 'https://site.test', { dm: true });
  assert.equal(m.embeds[0].url, 'https://site.test/fixtures');
  assert.equal(m.components[0].components[0].url, 'https://site.test/fixtures');
  assert.equal(m.components[0].components[1].custom_id, 'updates:off');
  assert.deepEqual(m.allowed_mentions.parse, []);
});

test('only administrators can send', async () => {
  const res = await call(announceHandler(fakeDb({ role: 'editor' }), env, { fetchImpl: () => assert.fail() }), { action: 'signup' });
  assert.equal(res.status, 403);
});

test('a blocked member counts as failed and someone who left is removed', async () => {
  const db = fakeDb({ pending: ['ok', 'blocked', 'left'] });
  const fetchImpl = async (url, { body }) => {
    const id = JSON.parse(body).recipient_id;
    if (id === 'blocked') return answer(403, { code: 50007 });
    if (id === 'left') return answer(403, { code: 50278 });
    return answer(200, { id: 'c' });
  };
  const res = await (await call(announceHandler(db, env, { fetchImpl, sleep: async () => {} }), { action: 'send', id: 'a' })).json();
  assert.deepEqual([res.sent, res.failed, res.remaining], [1, 2, 0]);
  assert.deepEqual(db.state.removed, ['left']);
});

test('stops when Discord says too fast, keeping the rest for later', async () => {
  const db = fakeDb({ pending: ['a', 'b', 'c'] });
  const fetchImpl = async (url, { body }) =>
    JSON.parse(body).recipient_id === 'b' ? answer(403, { code: 40003 }) : answer(200, { id: 'c' });
  const res = await (await call(announceHandler(db, env, { fetchImpl, sleep: async () => {} }), { action: 'send', id: 'a' })).json();
  assert.deepEqual([res.sent, res.remaining], [1, 2]);
  assert.match(res.stopped, /too fast/);
  assert.deepEqual(db.state.pending, ['b', 'c']);
});

test('buttons only work when signed by Discord', async () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const hexKey = publicKey.export({ type: 'spki', format: 'der' }).subarray(-32).toString('hex');
  const saved = [];
  const handler = buttonHandler({ from: () => ({ upsert: async (row) => { saved.push(row); return {}; } }) }, hexKey);
  const send = (payload, tamper = '') => {
    const body = JSON.stringify(payload);
    const signature = crypto.sign(null, Buffer.from(`123${body}`), privateKey).toString('hex');
    return handler(new Request('http://x', {
      method: 'POST', headers: { 'x-signature-ed25519': signature, 'x-signature-timestamp': '123' }, body: body + tamper,
    }));
  };
  assert.equal((await (await send({ type: 1 })).json()).type, 1);
  const press = { type: 3, member: { user: { id: '123456789', username: 'sam' } }, data: { custom_id: 'updates:on' } };
  assert.equal((await send(press, ' ')).status, 401);
  assert.equal(saved.length, 0);
  assert.match((await (await send(press)).json()).data.content, /Done/);
  assert.deepEqual(saved, [{ discord_id: '123456789', username: 'sam' }]);
});
