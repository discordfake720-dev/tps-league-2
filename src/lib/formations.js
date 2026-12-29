export const FORMATIONS = [
  ['1-2-1', '5-a-side, 1-2-1'],
  ['2-2', '5-a-side, 2-2'],
  ['2-3-1', '7-a-side, 2-3-1'],
  ['3-2-1', '7-a-side, 3-2-1'],
  ['4-3-3', '11-a-side, 4-3-3'],
  ['4-4-2', '11-a-side, 4-4-2'],
  ['3-5-2', '11-a-side, 3-5-2'],
];

/** Lines from goalkeeper to attack; each entry is { index, position }. */
export function formationLines(formation) {
  const outfield = formation.split('-').map(Number);
  let index = 0;
  return [1, ...outfield].map((count, line) => {
    const position = line === 0 ? 'GK' : line === 1 ? 'DF' : line === outfield.length ? 'FW' : 'MF';
    return Array.from({ length: count }, () => ({ index: index++, position }));
  });
}

export const PITCH_POSITIONS = ['GK', 'RB', 'CB', 'LB', 'CDM', 'CM', 'CAM', 'RM', 'LM', 'RW', 'LW', 'ST', 'CF'];

const DEFAULT_LABEL = { GK: 'GK', DF: 'CB', MF: 'CM', FW: 'ST' };

/** The position shown under a pick: the admin's choice, else one that fits the line. */
export const positionLabel = (detail, linePosition) => detail?.pos || DEFAULT_LABEL[linePosition];

/** Form value -> stored rating: 1 to 10 with one decimal, or null if left empty. */
export function cleanRating(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const rating = Number(String(value).replace(',', '.'));
  if (!(rating >= 1 && rating <= 10)) throw new Error('Ratings must be between 1 and 10, for example 8.5.');
  return Math.round(rating * 10) / 10;
}
