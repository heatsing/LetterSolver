import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matchClue, nextGuess, parseClues, rankDictionary } from '../src/lib/letter-puzzles.ts';

test('anagrams use the entire input, preserve duplicate counts and skip the original', () => {
  const [clue] = parseClues('anagram', ' S t a T e ');
  assert.deepEqual(matchClue(clue, ['state', 'taste', 'teats', 'seat', 'seats']), ['taste', 'teats']);
  const [blanks] = parseClues('anagram', 'p?p?e');
  assert.deepEqual(matchClue(blanks, ['paper', 'apple', 'appel', 'peace', 'piper', 'pipe']), ['paper', 'apple', 'appel', 'piper']);
});

test('jumble rows stay separate, handle duplicates and preserve the supplied order', () => {
  const clues = parseClues('jumble', ' DNI KDI,\nDNI  ');
  assert.deepEqual(clues.map(c => matchClue(c, ['din', 'kid', 'kind', 'did'])), [['din'], ['kid'], ['din']]);
});

test('Hangman respects positions, all copies of known letters and missed guesses', () => {
  const [clue] = parseClues('hangman', ' _ a ? _ e', 's, T');
  assert.deepEqual(matchClue(clue, ['baker', 'cable', 'eagle', 'table', 'sauce', 'maple']), ['cable', 'maple']);
  const [doubles] = parseClues('hangman', 'aPP_e');
  assert.deepEqual(matchClue(doubles, ['apple', 'aPple', 'ample', 'apppe']), ['apple']);
});

test('next guesses count each matching word once and skip revealed letters', () => {
  assert.deepEqual(nextGuess('a___', ['ally', 'army', 'area']), ['r', 2]);
  assert.deepEqual(nextGuess('_a__', ['ball', 'fall', 'farm']), ['f', 2]);
  assert.equal(nextGuess('cat', ['cat']), undefined);
  assert.equal(nextGuess('____', []), undefined);
});

test('reject malformed, oversized and contradictory input', () => {
  assert.throws(() => parseClues('hangman', 'a__le', 'A'));
  assert.throws(() => parseClues('hangman', '_1_'));
  assert.throws(() => parseClues('hangman', 'a__le', '5'));
  assert.throws(() => parseClues('anagram', '????'));
  assert.throws(() => parseClues('anagram', 'abcdefghiabcdefg'));
  assert.throws(() => parseClues('jumble', 'ab cd ef gh ij kl mn'));
  assert.throws(() => parseClues('jumble', '  , '));
  assert.throws(() => parseClues('jumble', 'hi a'));
  assert.throws(() => parseClues('jumble', 'mis?'));
});

test('common words come first and are limited to entries in the full dictionary', () => {
  assert.deepEqual(rankDictionary(['tea', 'eat', 'tea', 'zzz'], ['ate', 'eat', 'tea']), ['tea', 'eat', 'ate']);
});

test('examples on the three pages are solvable with the shipped English files', () => {
  const cases = [
    ['anagram', 'listen', ['silent', 'enlist', 'tinsel']],
    ['anagram', 'stressed', ['desserts']],
    ['anagram', 'elbow', ['below']],
    ['anagram', 'night', ['thing']],
    ['anagram', 'state', ['taste']],
    ['anagram', 'p?p?e', ['apple', 'paper']],
    ['jumble', 'dnik', ['kind']],
    ['jumble', 'edarb', ['bread', 'beard']],
    ['jumble', 'tonse', ['stone', 'tones', 'notes']],
    ['hangman', '_a__e', ['cable', 'maple', 'table']],
    ['hangman', 'a__le', ['apple', 'ample']],
  ];
  for (const [mode, input, expected] of cases) {
    const dictionary = JSON.parse(readFileSync(`public/data/words_${input.length}.json`, 'utf8'));
    const result = matchClue(parseClues(mode, input)[0], dictionary);
    for (const word of expected) assert.ok(result.includes(word), `${input} → ${word}`);
  }
});
