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
