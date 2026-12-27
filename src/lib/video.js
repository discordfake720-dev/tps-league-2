/** The video id from any common YouTube address, or null if it isn't one. */
export function youtubeId(address) {
  let url;
  try {
    url = new URL(String(address).trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  const host = url.hostname.replace(/^(www\.|m\.)/, '');
  let id = null;
  if (host === 'youtu.be') id = url.pathname.slice(1);
  if (host === 'youtube.com') {
    id = url.pathname === '/watch' ? url.searchParams.get('v') : url.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1];
  }
  return /^[\w-]{11}$/.test(id ?? '') ? id : null;
}

/** Form value -> stored value. Throws a helpful message for other links. */
export function cleanVideoUrl(value) {
  const text = value?.trim();
  if (!text) return null;
  const id = youtubeId(text);
  if (!id) throw new Error('Paste a YouTube link, for example https://youtu.be/... (it must start with https).');
  return `https://youtu.be/${id}`;
}
