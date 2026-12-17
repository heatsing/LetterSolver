import { getWordsByLength } from '@/lib/words-data';
import type { WordMatch } from './word-lists';

// Read and sort each length once per static build, including the availability
// checks for neighboring pages. Empty lists keep their URL but get no link.
function load(length: number) {
  const words = getWordsByLength(length);
  return {
    words,
    start: new Set(words.map(word => word[0])),
    end: new Set(words.map(word => word[word.length - 1])),
    contain: new Set(words.join('')),
  };
}

const cache = new Map<number, ReturnType<typeof load>>();

export function listDictionary(length: number) {
  let list = cache.get(length);
  if (!list) {
    list = load(length);
    cache.set(length, list);
  }
  return list;
}

export function hasList(kind: WordMatch, letter: string, length: number) {
  return listDictionary(length)[kind].has(letter);
}
