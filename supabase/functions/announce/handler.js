// Sends announcements to Discord. The bot token stays on Supabase's servers.
// Only a signed-in administrator can use this.
const API = 'https://discord.com/api/v10';
const BATCH = 8;
export const KINDS = {
  results: 'Results and stats', fixtures: 'New fixtures', totw: 'Team of the Week',
  transfers: 'Transfers', news: 'News', update: 'League update',
};

// Errors that mean "stop now": bad token, bot flagged, or opening DMs too fast.
const isFatal = (r) => r.status === 401 || [20026, 40002, 40003].includes(r.body?.code);
// Errors that mean this person can't be reached any more: unknown user, or left the server.
const isGone = (r) => [10013, 50278].includes(r.body?.code);

export function buildMessage({ kind, title, message, path }, siteUrl, { dm = false } = {}) {
  const url = siteUrl + path;
  const buttons = [{ type: 2, style: 5, label: 'Open the website', url }];
  if (dm) buttons.push({ type: 2, style: 2, label: 'Stop DMs', custom_id: 'updates:off' });
  return {
    embeds: [{
      color: 0x111111,
      author: { name: 'TPS Stars League', icon_url: `${siteUrl}/logo.png`, url: siteUrl },
      title,
      url,
      description: message,
      footer: { text: `Updated: ${KINDS[kind]}` },
      timestamp: new Date().toISOString(),
    }],
    components: [{ type: 1, components: buttons }],
    allowed_mentions: { parse: [] }, // never ping @everyone by accident
  };
}

export const SIGNUP_MESSAGE = {
  embeds: [{
    color: 0x111111,
    title: 'Get TSL updates in your DMs',
    description: 'Press **Turn on DMs** and the bot will message you when results, fixtures, the Team of the Week or league news are updated. You can stop at any time.',
  }],
  components: [{
    type: 1,
    components: [
      { type: 2, style: 1, label: 'Turn on DMs', custom_id: 'updates:on' },
      { type: 2, style: 2, label: 'Turn off', custom_id: 'updates:off' },
    ],
  }],
  allowed_mentions: { parse: [] },
};

export function createHandler(db, env, { fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const siteUrl = String(env.SITE_URL ?? '').replace(/\/+$/, '');
  const headers = {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
  };
  const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });

  async function discord(path, payload) {
    for (let attempt = 0; ; attempt += 1) {
      const response = await fetchImpl(API + path, {
        method: 'POST',
        headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => ({}));
      const wait = Number(body.retry_after);
      if (response.status !== 429 || attempt >= 2 || !(wait <= 10)) return { ok: response.ok, status: response.status, body };
      await sleep(wait * 1000 + 250);
    }
  }

  const explain = (r) => {
    if (r.status === 401) return 'Discord rejected the bot token. Check the DISCORD_BOT_TOKEN secret.';
    if (r.status === 429 || r.body?.code === 40003) return 'Discord says the bot is messaging too fast. Wait a while, then press Continue.';
    if (r.body?.code === 20026) return 'Discord has flagged this bot and blocked its DMs. Check the Developer Portal.';
    if ([10003, 50001, 50013].includes(r.body?.code)) return 'The bot cannot post in that channel. Check DISCORD_CHANNEL_ID and the channel permissions.';
    return `Discord error: ${r.body?.message ?? r.status}`;
  };

  async function sendBatch(announcement) {
    const { data: batch, error } = await db.rpc('claim_announcement_batch', { p_id: announcement.id, p_size: BATCH });
    if (error) throw error;
    const payload = buildMessage(announcement, siteUrl, { dm: true });
    let sent = 0;
    let failed = 0;
    let release = [];
    let stopped = null;
    for (const [i, userId] of batch.entries()) {
      let result = await discord('/users/@me/channels', { recipient_id: userId });
      if (result.ok) result = await discord(`/channels/${result.body.id}/messages`, payload);
      if (result.ok) sent += 1;
      else if (isFatal(result) || result.status === 429) {
        release = batch.slice(i);
        stopped = explain(result);
        break;
      } else {
        failed += 1;
        if (isGone(result)) await db.from('discord_subscribers').delete().eq('discord_id', userId);
      }
      await sleep(1000); // stay well under Discord's limits
    }
    const { data: row, error: saveError } = await db.rpc('record_announcement', {
      p_id: announcement.id, p_sent: sent, p_failed: failed, p_release: release,
    });
    if (saveError) throw saveError;
    return { sent: row.sent, failed: row.failed, total: row.total, remaining: row.pending.length, stopped };
  }

  async function act(body, userId) {
    const { action } = body ?? {};
    const missing = ['DISCORD_BOT_TOKEN', 'SITE_URL'].filter((key) => !env[key]);

    if (action === 'status') {
      const { count, error } = await db.from('discord_subscribers').select('discord_id', { count: 'exact', head: true });
      if (error) throw error;
      const { data, error: listError } = await db.from('announcements').select('*').order('created_at', { ascending: false }).limit(8);
      if (listError) throw listError;
      return reply(200, {
        missing,
        hasChannel: Boolean(env.DISCORD_CHANNEL_ID),
        siteUrl,
        subscribers: count,
        history: data.map(({ pending, created_by, ...row }) => ({ ...row, remaining: pending.length })),
      });
    }

    if (missing.length) return reply(400, { error: `Add these secrets in Supabase first: ${missing.join(', ')}.` });

    if (action === 'signup') {
      if (!env.DISCORD_CHANNEL_ID) return reply(400, { error: 'Add the DISCORD_CHANNEL_ID secret first.' });
      const result = await discord(`/channels/${env.DISCORD_CHANNEL_ID}/messages`, SIGNUP_MESSAGE);
      return result.ok ? reply(200, { ok: true }) : reply(502, { error: explain(result) });
    }

    if (action === 'create') {
      const title = String(body.title ?? '').trim();
      const message = String(body.message ?? '').trim();
      const path = String(body.path ?? '/');
      const { kind, toChannel = false, toDms = false } = body;
      if (!Object.hasOwn(KINDS, kind)) return reply(400, { error: 'Choose what was updated.' });
      if (!title || title.length > 100) return reply(400, { error: 'Enter a title of up to 100 characters.' });
      if (!message || message.length > 1500) return reply(400, { error: 'Enter a message of up to 1500 characters.' });
      if (!/^\/([a-z0-9-]+(\/[a-z0-9-]+)*)?$/i.test(path)) return reply(400, { error: 'That is not a page on your website.' });
      if (!toChannel && !toDms) return reply(400, { error: 'Choose the channel, DMs, or both.' });
      if (toChannel && !env.DISCORD_CHANNEL_ID) return reply(400, { error: 'Add the DISCORD_CHANNEL_ID secret first.' });

      let pending = [];
      if (toDms) {
        const { data, error } = await db.from('discord_subscribers').select('discord_id').order('created_at').limit(1000);
        if (error) throw error;
        pending = data.map((row) => row.discord_id);
      }
      if (toChannel) {
        const result = await discord(`/channels/${env.DISCORD_CHANNEL_ID}/messages`, buildMessage({ kind, title, message, path }, siteUrl));
        if (!result.ok) return reply(502, { error: explain(result) });
      }
      const { data: row, error } = await db.from('announcements').insert({
        kind, title, message, path, in_channel: toChannel, total: pending.length, pending, created_by: userId,
      }).select().single();
      if (error) throw error;
      return reply(200, { id: row.id, total: row.total, remaining: row.total, sent: 0, failed: 0 });
    }

    if (action === 'send') {
      const { data: row, error } = await db.from('announcements').select('*').eq('id', body.id).single();
      if (error || !row) return reply(404, { error: 'That announcement no longer exists.' });
      return reply(200, await sendBatch(row));
    }

    return reply(400, { error: 'Unknown action.' });
  }

  return async function handle(request) {
    if (request.method === 'OPTIONS') return new Response('ok', { headers });
    if (request.method !== 'POST') return reply(405, { error: 'Use POST.' });
    const token = request.headers.get('Authorization')?.replace(/^Bearer /i, '');
    if (!token) return reply(401, { error: 'Sign in first.' });
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth?.user) return reply(401, { error: 'Your session has expired. Sign in again.' });
    const { data: caller } = await db.from('users').select('role').eq('id', auth.user.id).single();
    if (caller?.role !== 'admin') return reply(403, { error: 'Only administrators can send announcements.' });

    let body;
    try {
      body = await request.json();
    } catch {
      return reply(400, { error: 'Invalid request.' });
    }
    try {
      return await act(body, auth.user.id);
    } catch (e) {
      console.error(e);
      return reply(500, { error: 'The database request failed. Did you run the Discord migration?' });
    }
  };
}
