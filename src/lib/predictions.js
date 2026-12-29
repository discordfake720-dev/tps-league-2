import { supabase } from './supabase';

const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private browsing: the vote still counts, it just isn't remembered.
  }
};

let voter;
function voterId() {
  voter ??= read('tsl-voter');
  if (!voter) {
    voter = crypto.randomUUID();
    write('tsl-voter', voter);
  }
  return voter;
}

export const myPick = (fixtureId) => read(`tsl-pick-${fixtureId}`);

// Several matches on one page are fetched with a single request.
let queue = null;
export function fetchCounts(fixtureId) {
  if (!queue) {
    const ids = new Set();
    queue = { ids };
    queue.result = Promise.resolve().then(async () => {
      queue = null;
      const { data, error } = await supabase.rpc('prediction_counts', { p_fixtures: [...ids] });
      if (error) throw error;
      return new Map(data.map((row) => [row.fixture_id, row]));
    });
  }
  queue.ids.add(fixtureId);
  return queue.result.then((map) => {
    const row = map.get(fixtureId);
    return { home: Number(row?.home ?? 0), draw: Number(row?.draw ?? 0), away: Number(row?.away ?? 0) };
  });
}

export async function castPrediction(fixtureId, choice) {
  const { error } = await supabase.rpc('cast_prediction', { p_fixture: fixtureId, p_voter: voterId(), p_choice: choice });
  if (error) throw new Error(error.code === 'P0001' ? error.message : 'Your prediction could not be saved. Try again.');
  write(`tsl-pick-${fixtureId}`, choice);
}
