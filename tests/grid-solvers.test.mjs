import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adjacentSearch, gridSamples, parseGrid, sideSearch, straightSearch } from '../src/lib/grid-solvers.ts';

test('Grid input accepts whitespace but rejects ragged rows, invalid symbols and duplicate sides', () => {
  assert.deepEqual(parseGrid('Ab c\r\nd e F', 'search'), ['abc','def']);
  assert.deepEqual(parseGrid('ABCDEFGHI','boggle'), ['abc','def','ghi']);
  assert.deepEqual(parseGrid('TUI HNO DRW EAB','sides'), ['tui','hno','drw','eab']);
  assert.throws(() => parseGrid('abc/ef', 'search'));
  assert.throws(() => parseGrid('abc/def', 'boggle'));
  assert.throws(() => parseGrid('abcd/efgh/ijkl/mno!', 'boggle'));
  assert.throws(() => parseGrid('abc/def/ghi/aba', 'sides'));
  assert.throws(() => parseGrid('a'.repeat(41), 'search'));
  assert.throws(() => straightSearch(['abc'], ''));
});

test('Word search reports all eight directions, deduplicates targets and never turns or wraps rows', () => {
  const result = straightSearch(['abc','def','ghi'],'abc cba,adg,gda aei iea ceg gec ABC abc CDE ABE');
  assert.deepEqual(result.matches.map(m => m.path), [
    [0,1,2],[2,1,0],[0,3,6],[6,3,0],[0,4,8],[8,4,0],[2,4,6],[6,4,2],
  ]);
  assert.deepEqual(result.missing, ['cde','abe']);
  const example = straightSearch(parseGrid(gridSamples.search,'search'),gridSamples.targets);
  assert.deepEqual(example.missing, []);
  assert.deepEqual(example.matches.find(m => m.word === 'bear').path, [23,22,21,20]);
});

test('Adjacent search turns, forbids tile reuse and supports Qu or Q', () => {
  const familiar = ['cite','craft','cic','ca'];
  const rows = parseGrid(gridSamples.boggle,'boggle');
  assert.deepEqual(adjacentSearch(rows,familiar).matches, [{word:'cite',path:[0,5,2,6]}]);
  assert.deepEqual(adjacentSearch(rows,familiar,true,5).matches, []);
  const q = ['qit','afx','jkw'];
  assert.deepEqual(adjacentSearch(q,['quit','qat','ququ','qua']).matches, [
    {word:'quit',path:[0,1,2]}, {word:'qua',path:[0,3]},
  ]);
  assert.deepEqual(adjacentSearch(q,['quit','qit'],false).matches, [{word:'qit',path:[0,1,2]}]);
  assert.deepEqual(adjacentSearch(['abc','dex','zax'],['aba']).matches, []);
  assert.deepEqual(adjacentSearch(['abc','dax','zex'],['aba']).matches, [{ word:'aba', path:[0,1,4] }]);
});

test('Side chains allow nonconsecutive repetitions, reject same-side letters and require linked words', () => {
  const rows = parseGrid(gridSamples.sides,'sides');
  const result = sideSearch(rows,['thunder','rainbow','that','tub','tea','there','else']);
  assert.deepEqual(result.chain, ['thunder','rainbow']);
  assert.ok(result.matches.some(m => m.word === 'that'));
  assert.ok(!result.matches.some(m => m.word === 'tub'));
  assert.deepEqual(sideSearch(rows,['thunder','ainbow']).chain, []);
  assert.deepEqual(sideSearch(rows,['thu','under','rainbow']).chain, ['thu','under','rainbow']);
});

test('The worked examples are available in the shipped familiar dictionary', () => {
  const list = [4,7].flatMap(n => JSON.parse(readFileSync(new URL('../public/data/words_common_' + n + '.json',import.meta.url),'utf8')));
  for (const word of ['cite','thunder','rainbow']) assert.ok(list.includes(word), word);
});
