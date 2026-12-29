// Discord calls this when a member presses "Turn on DMs" or "Turn off".
// Every request is signed by Discord; anything else is rejected.
const hex = (text) => new Uint8Array((String(text).match(/.{2}/g) ?? []).map((b) => parseInt(b, 16)));
const EPHEMERAL = 64; // only the person who pressed the button sees the reply

export function createHandler(db, publicKey) {
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const say = (content) => json({ type: 4, data: { content, flags: EPHEMERAL } });
  let key;

  async function verified(request, body) {
    const signature = request.headers.get('x-signature-ed25519');
    const timestamp = request.headers.get('x-signature-timestamp');
    if (!signature || !timestamp || !publicKey) return false;
    try {
      key ??= await crypto.subtle.importKey('raw', hex(publicKey), { name: 'Ed25519' }, false, ['verify']);
      return await crypto.subtle.verify({ name: 'Ed25519' }, key, hex(signature), new TextEncoder().encode(timestamp + body));
    } catch {
      return false;
    }
  }

  return async function handle(request) {
    if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
    const body = await request.text();
    if (!(await verified(request, body))) return json({ error: 'Bad signature.' }, 401);

    const interaction = JSON.parse(body);
    if (interaction.type === 1) return json({ type: 1 }); // Discord's ping

    const user = interaction.member?.user ?? interaction.user;
    const choice = interaction.data?.custom_id;
    if (!user || !['updates:on', 'updates:off'].includes(choice)) return say('Sorry, I don’t know that button.');

    const { error } = choice === 'updates:on'
      ? await db.from('discord_subscribers').upsert({ discord_id: user.id, username: user.username ?? '' })
      : await db.from('discord_subscribers').delete().eq('discord_id', user.id);
    if (error) return say('Something went wrong. Please try again in a minute.');
    return say(choice === 'updates:on'
      ? 'Done. You’ll get TSL updates by DM. Make sure you allow direct messages from this server.'
      : 'Done. You won’t get any more TSL DMs.');
  };
}
