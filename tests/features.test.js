import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanVideoUrl, youtubeId } from '../src/lib/video.js';
import { cleanRating, positionLabel, FORMATIONS, formationLines } from '../src/lib/formations.js';

test('accepts common YouTube links and nothing else', () => {
  for (const url of [
    'https://www.youtube.com/watch?v=abcdefghijk&t=5', 'https://youtu.be/abcdefghijk?si=x',
    'https://youtube.com/shorts/abcdefghijk', 'https://m.youtube.com/live/abcdefghijk',
  ]) assert.equal(youtubeId(url), 'abcdefghijk', url);
  for (const url of ['http://youtu.be/abcdefghijk', 'https://evil.com/watch?v=abcdefghijk', 'https://youtube.com.evil.com/x', 'javascript:alert(1)', 'hello']) {
    assert.equal(youtubeId(url), null, url);
  }
  assert.equal(cleanVideoUrl('  '), null);
  assert.equal(cleanVideoUrl('https://www.youtube.com/watch?v=abcdefghijk'), 'https://youtu.be/abcdefghijk');
  assert.throws(() => cleanVideoUrl('https://vimeo.com/1'));
});

test('formations have the right number of places', () => {
  for (const [formation, label] of FORMATIONS) {
    const places = formationLines(formation).flat();
    assert.equal(places.length, Number(label.split('-')[0]), formation);
    assert.deepEqual(places.map((p) => p.index), places.map((_, i) => i));
  }
});

test('ratings and position labels', () => {
  assert.equal(cleanRating(''), null);
  assert.equal(cleanRating('8,55'), 8.6);
  assert.equal(cleanRating(10), 10);
  for (const bad of ['0', '11', 'abc']) assert.throws(() => cleanRating(bad));
  assert.equal(positionLabel({}, 'FW'), 'ST');
  assert.equal(positionLabel({ pos: 'LW' }, 'FW'), 'LW');
});
