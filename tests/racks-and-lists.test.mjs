import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getRackScore, scrabbleExtras, unscramble } from '../src/lib/unscramble.ts';
import { prioritize, positionFilter, matchesLetter } from '../src/components/word-lists.ts';

const data = name => JSON.parse(readFileSync(new URL('../public/data/words_' + name + '.json', import.meta.url)));
test('blank tiles score zero and cannot be reused', () => {
  assert.equal(getRackScore('APPLE','PALE'), -1);
  assert.equal(getRackScore('apple','pa?le'), 6);
  assert.equal(getRackScore('qi','?i'), 1);
  assert.equal(getRackScore('tea','t?'), -1);
  assert.equal(getRackScore('TEAMSTER','MASTER?E'), 9);
});
test('English tile values differ by game', () => {
  assert.equal(getRackScore('VALUE','VALUE','wwf'), 11);
  assert.equal(getRackScore('VALUE','VALUE','scrabble'), 8);
  assert.equal(getRackScore('JUMP','JUMP','wordfeud'), 19);
});
test('exact, pattern-only, repeated-letter and suffix filters agree', () => {
  const words = ['pale','apple','apply','ample','papal','ape','pal'];
  assert.deepEqual(unscramble('ppale',words,{ exact: true }).map(x => x.word), ['apple']);
  assert.deepEqual(unscramble('',words,{pattern:'A??LE',contains:'pp'}).map(x => x.word), ['apple']);
  assert.deepEqual(unscramble('pale?',words,{starts:'a',ends:'le',sortBy:'alpha',sortDir:'asc'}).map(x => x.word), ['ample','apple']);
  assert.equal(unscramble('pale',words,{sortBy:'score',sortDir:'desc'})[0].word, 'pale');
});
test('extended lists keep all words and prioritize matching familiar ones', () => {
  const all = data('5'), common = data('common_5');
  const list = prioritize(all,common);
  assert.deepEqual(list.slice(0,common.length),common);
  assert.deepEqual(new Set(list),new Set(all));
  assert.ok(list.includes('baaed') && !common.includes('baaed'));
});
test('position controls preserve the current category', () => {
  const words = data('5').filter(w => matchesLetter(w,'start','b'));
  const regex = positionFilter('B?_a?',5);
  assert.ok(regex.test('bread'));
  assert.ok(!regex.test('beard'));
  assert.ok(words.filter(w => regex.test(w)).every(w => w.startsWith('b') && w[3] === 'a'));
  assert.equal(positionFilter('ab[cd',5),null);
});
test('supplemental spellings do not change ENABLE1', () => {
  const set = new Set([...data('board_2'), ...data('board_3')]);
  assert.ok(scrabbleExtras.includes('qi') && scrabbleExtras.includes('za'));
  assert.ok(scrabbleExtras.every(word => !set.has(word)));
});
