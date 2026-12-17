import test from 'node:test';
import assert from 'node:assert/strict';
import { loadWordleWords, solveWordleClues } from '../src/lib/wordle-clues.ts';

const example = { letters: 'SHEEP', colors: ['green', 'gray', 'green', 'gray', 'yellow'] };
const row = (letters, ...colors) => ({ letters, colors });

test('Green and empty positions preserve all five slots and frequency order', () => {
  const words = ['speak', 'bleak', 'crane', 'aback', 'cat'];
  assert.deepEqual(solveWordleClues(words, [row('__E__', 'gray', 'gray', 'green')]), ['speak', 'bleak']);
});

test('Misplaced letters must move even when another copy is allowed', () => {
  const words = ['train', 'raise', 'apply', 'enter'];
  assert.deepEqual(solveWordleClues(words, [row('_R___', 'green', 'yellow')]), ['raise', 'enter']);
});

test('SHEEP example allows a gray duplicate after the one green E', () => {
  const words = ['speak', 'speed', 'sleep', 'sneak', 'spend', 'spell', 'spelt', 'sheep'];
  assert.deepEqual(solveWordleClues(words, [example]), ['speak', 'spend', 'spell', 'spelt']);
  assert.deepEqual(solveWordleClues(words, [example, row('____K', 'gray', 'gray', 'gray', 'gray', 'green')]), ['speak']);
});

test('Greens take precedence over earlier misplaced duplicates', () => {
  const words = ['speak', 'speed', 'seems'];
  assert.deepEqual(solveWordleClues(words, [row('_EE__', 'green', 'gray', 'green')]), ['speak']);
  assert.deepEqual(solveWordleClues(words, [row('_EE__', 'green', 'yellow', 'green')]), ['speed']);
});

test('Two yellows consume two copies. The same clue in another row does not double count', () => {
  const words = ['level', 'plane', 'apple'];
  const clue = row('_LL__', 'green', 'yellow', 'yellow');
  assert.deepEqual(solveWordleClues(words, [clue, clue]), ['level']);
  assert.deepEqual(solveWordleClues(words, [row('_LL__', 'green', 'yellow', 'gray')]), ['apple']);
});

test('Include counts repeated letters and exclude removes the letter everywhere', () => {
  const words = ['level', 'steel', 'lemon'];
  assert.deepEqual(solveWordleClues(words, [], 'EE', 'T'), ['level']);
  assert.deepEqual(solveWordleClues(words, [], 'E', 'e'), []);
});

test('Dictionary selection is exact. Invalid responses never switch to a different list', async t => {
  const calls = [];
  const responses = [new Response('["speak"]'), new Response('["speak","spelt"]'), new Response('', {status: 503}), new Response('["xx"]')];
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(url);
    return responses.shift();
  });
  const { signal } = new AbortController();
  assert.deepEqual(await loadWordleWords('strict', signal), ['speak']);
  assert.deepEqual(await loadWordleWords('wide', signal), ['speak', 'spelt']);
  await assert.rejects(loadWordleWords('strict', signal));
  await assert.rejects(loadWordleWords('wide', signal));
  const files = ['/data/words_wordle_answers_5.json', '/data/words_wordle_5.json'];
  assert.deepEqual(calls, [...files, ...files]);
});
