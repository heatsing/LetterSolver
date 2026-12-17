import test from 'node:test';
import assert from 'node:assert/strict';
import { contentKey, verifiedDate, checkDate } from '../scripts/sitemap-history.mjs';

const page = '<title>Words</title><meta name="description" content="Clues">' +
  '<header><img src="a.png"></header><main><astro-island uid="random">' +
  '<a href="/list/">Search</a><p>Words with A</p></astro-island>' +
  '<script src="build1.js"></script></main><footer>2026</footer>';
const key = contentKey(page);

test('layout changes, bundle names and build IDs leave the content date stable', () => {
  const next = page.replace('random', 'other').replace('a.png', 'b.webp').replace('2026', '2027').replace('build1', 'build2');
  assert.equal(key, contentKey(next));
  assert.equal(verifiedDate(['2024-02-29', key], key), '2024-02-29');
});
test('unreviewed changes omit the old date, including links and page metadata', () => {
  for (const part of ['Words with A', '/list/', 'Search', 'Clues', '<title>Words']) {
    const next = page.replace(part, part + 's');
    assert.equal(verifiedDate(['2024-02-29', key], contentKey(next)), null);
  }
  assert.equal(verifiedDate(undefined, key), null);
  assert.throws(() => contentKey('<html>missing main</html>'));
});
test('reject impossible, future or non-ISO release dates', () => {
  for (const date of ['2023-02-29','9999-12-31','2024-1-2','Jan 23','2024-13-01']) assert.throws(() => checkDate(date));
});
