// All reads and writes to Supabase go through this file.
import { supabase } from './supabase';

const PAGE = 1000;

function friendly(error) {
  if (!error) return null;
  if (error.code === '42501') return new Error('Your account does not have permission to do that.');
  if (error.code === '23505') return new Error('That already exists. Check for a duplicate name or shirt number.');
  if (error.code === '23503')
    return new Error('This record is used elsewhere (for example a team with fixtures), so it cannot be deleted. Mark the team inactive instead.');
  if (error.code === 'PGRST205' || error.code === 'PGRST202')
    return new Error('The database needs updating. Run the newest files in supabase/migrations (see the README).');
  return new Error(error.message || 'Something went wrong. Please try again.');
}

const unwrap = ({ data, error }) => {
  if (error) throw friendly(error);
  return data;
};

// Supabase returns at most 1000 rows per request, so page through everything.
async function selectAll(table, orderBy) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    let query = supabase.from(table).select('*');
    for (const column of orderBy) query = query.order(column);
    const page = unwrap(await query.range(from, from + PAGE - 1));
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

export async function fetchLeague() {
  const [settings, teams, players, fixtures, results, stats, transfers, news, competitions, team_of_week] = await Promise.all([
    supabase.from('league_settings').select('*').eq('id', 1).single().then(unwrap),
    selectAll('teams', ['name', 'id']),
    selectAll('players', ['name', 'id']),
    selectAll('fixtures', ['kickoff', 'id']),
    selectAll('results', ['fixture_id']),
    selectAll('player_match_stats', ['fixture_id', 'player_id']),
    selectAll('transfers', ['transfer_date', 'created_at', 'id']),
    selectAll('news', ['published_at', 'id']),
    selectAll('competitions', ['created_at', 'id']),
    selectAll('team_of_week', ['created_at', 'id']),
  ]);
  return { settings, teams, players, fixtures, results, stats, transfers: transfers.reverse(), news: news.reverse(), competitions, team_of_week };
}

// Row Level Security filters blocked updates/deletes down to zero rows without
// raising an error, so always ask for the affected rows and check them.
function expectRow(rows) {
  if (!rows?.length) throw new Error('Nothing was changed. The record may be gone, or your account lacks permission.');
  return rows[0];
}

export async function saveRow(table, values, id) {
  const query = id ? supabase.from(table).update(values).eq('id', id) : supabase.from(table).insert(values);
  return expectRow(unwrap(await query.select()));
}

export async function deleteRow(table, id) {
  expectRow(unwrap(await supabase.from(table).delete().eq('id', id).select()));
}

export const saveResult = async (args) => unwrap(await supabase.rpc('save_result', args));
export const clearResult = async (fixtureId) => unwrap(await supabase.rpc('clear_result', { p_fixture: fixtureId }));
export const recordTransfer = async (args) => unwrap(await supabase.rpc('record_transfer', args));
export const deleteTransfer = async (id) => unwrap(await supabase.rpc('delete_transfer', { p_id: id }));

// Where each kind of picture is stored and how it is prepared before upload.
const IMAGE_KINDS = {
  logo: { bucket: 'team-logos', folder: '', max: 512 },
  player: { bucket: 'media', folder: 'players/', max: 512, square: true, type: 'image/jpeg' },
  news: { bucket: 'media', folder: 'news/', max: 1600, type: 'image/jpeg' },
};
const EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

/**
 * Scales large pictures down in the browser. Player and news pictures are also
 * re-saved as JPEG, which drops hidden details such as the location of a photo.
 */
async function prepareImage(file, { max, square, type }) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('That file could not be read as an image.');
  });
  const side = Math.min(bitmap.width, bitmap.height);
  const width = square ? side : bitmap.width;
  const height = square ? side : bitmap.height;
  const scale = Math.min(1, max / Math.max(width, height));
  if (!type && scale === 1) return file;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  if (type === 'image/jpeg') {
    context.fillStyle = '#fff'; // JPEG has no transparency
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(bitmap, (bitmap.width - width) / 2, (bitmap.height - height) / 2, width, height, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, type ?? 'image/png', 0.85));
}

/** Uploads a picture and returns its public address. */
export async function uploadImage(kind, file) {
  const options = IMAGE_KINDS[kind];
  if (!EXTENSIONS[file.type]) throw new Error('Choose a PNG, JPG or WebP image.');
  if (file.size > 10 * 1024 * 1024) throw new Error('Choose a picture smaller than 10 MB.');
  const image = await prepareImage(file, options);
  if (image.size > 2 * 1024 * 1024) throw new Error('That picture is still over 2 MB. Try a smaller one.');
  const path = `${options.folder}${crypto.randomUUID()}.${EXTENSIONS[image.type]}`;
  unwrap(await supabase.storage.from(options.bucket).upload(path, image, { contentType: image.type }));
  return supabase.storage.from(options.bucket).getPublicUrl(path).data.publicUrl;
}

/** Best-effort removal of an uploaded picture that is no longer used. */
export async function removeImage(publicUrl) {
  const match = publicUrl?.match(/\/object\/public\/(team-logos|media)\/(.+)$/);
  if (match) await supabase.storage.from(match[1]).remove([match[2]]);
}

/**
 * Saves a row together with its picture: uploads the new file first, undoes the
 * upload if saving fails, and deletes the picture it replaces.
 */
export async function saveWithImage({ kind, table, values, column, file, id, previousUrl }) {
  const uploaded = file ? await uploadImage(kind, file) : null;
  const row = uploaded ? { ...values, [column]: uploaded } : values;
  try {
    await saveRow(table, row, id);
  } catch (e) {
    if (uploaded) await removeImage(uploaded);
    throw e;
  }
  if (previousUrl && previousUrl !== row[column]) await removeImage(previousUrl);
}

export const listUsers = async () => unwrap(await supabase.from('users').select('*').order('created_at'));

export async function manageUser(body) {
  const { data, error } = await supabase.functions.invoke('manage-users', { body });
  if (error) {
    const detail = await error.context?.json?.().catch(() => null);
    throw new Error(
      detail?.error ?? 'Could not reach the manage-users function. Check that it is deployed (see the README).',
    );
  }
  return data;
}

export async function announce(body) {
  const { data, error } = await supabase.functions.invoke('announce', { body });
  if (error) {
    const detail = await error.context?.json?.().catch(() => null);
    throw new Error(detail?.error ?? 'Could not reach the announce function. Check that it is deployed (see DISCORD-SETUP.md).');
  }
  return data;
}
