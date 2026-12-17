import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { includesLetters, matchesLetter, positionFilter, readClue } from '../src/components/word-lists.ts';
import { combinations } from '../src/lib/combinations.ts';
import { combinationGuides } from '../src/lib/combination-guides.ts';
import { getLengthPath, lengthDirectory } from '../src/lib/length-slugs.ts';

const data = name => JSON.parse(readFileSync(new URL('../public/data/words_' + name + '.json', import.meta.url)));
test('unordered clues distinguish repeated, separated and adjacent letters', () => {
  assert.ok(includesLetters('rouge', 'egu'));
  assert.ok(includesLetters('rogue', 'egu'));
  assert.ok(includesLetters('level', 'ee'));
  assert.ok(!includesLetters('level', 'eee'));
  assert.ok(!includesLetters('great', 'gg'));
  assert.ok(includesLetters('great', ''));
  assert.ok(!matchesLetter('great', 'contain', 'eg'));
  assert.ok(matchesLetter('legal', 'contain', 'eg'));
  assert.ok(matchesLetter('great', 'include', 'eg'));
  assert.ok(!matchesLetter('legal', 'include', 'egu'));
});

test('cross-length shortcuts accept only known filters that fit the target length', () => {
  assert.deepEqual(readClue('#starts=be', 11), { starts: 'BE' });
  assert.deepEqual(readClue('#includes=egu', 3), { includes: 'EGU' });
  for (const hash of ['#includes=egu', '#includes=', '#includes=a&ends=b', '#ends=1', '#profile=aa', '#__proto__=aa', '#quick-filters']) {
    assert.equal(readClue(hash, 2), null);
  }
});

test('every combination guide has distinct words and accurate examples', () => {
  const words = data(5);
  const common = new Set(data('common_5'));
  const sets = new Set();
  for (const { letters, kind } of combinations) {
    const matches = words.filter(w => matchesLetter(w, kind, letters));
    const reference = words.filter(w => kind === 'start' ? w.startsWith(letters) : [...letters].every(c => w.includes(c)));
    assert.deepEqual(matches, reference);
    assert.ok(matches.filter(w => common.has(w)).length >= 4);
    sets.add(matches.join(','));
    const guide = combinationGuides[letters];
    for (const {pattern, note} of guide.examples) {
      assert.equal(pattern.length, 5);
      const check = positionFilter(pattern, 5);
      const filtered = matches.filter(w => check.test(w));
      assert.ok(filtered.length && filtered.length < matches.length);
      const examples = note.match(/\b[A-Z]{5}\b/g);
      assert.ok(examples?.length);
      for (const word of examples) {
        assert.ok(common.has(word.toLowerCase()) && filtered.includes(word.toLowerCase()), word + ' for ' + pattern);
      }
    }
  }
  assert.equal(sets.size, combinations.length);
  assert.equal(new Set(combinations.map(c => c.path)).size, combinations.length);
});

test('the directory links all 14 lengths to nonempty dictionaries', () => {
  assert.deepEqual(lengthDirectory, Array.from({ length: 14 }, (_, i) => i + 2));
  for (const n of lengthDirectory) {
    assert.match(getLengthPath(n), /^\/[a-z]+-letter-words\/$/);
    for (const prefix of ['', 'common_', 'board_']) {
      const words = data(prefix + n);
      assert.ok(words.length > 0 && words.every(w => w.length === n));
    }
  }
});
