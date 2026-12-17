import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { matchesLetter, type ListMatch, type WordMatch } from './word-lists';

function read(file: string): string[] {
  return JSON.parse(readFileSync(join(process.cwd(), 'public/data', file + '.json'), 'utf8'));
}
function load(length: number) {
  const words = read('words_' + length);
  return {
    words,
    common: read('words_common_' + length),
    board: read('words_board_' + length),
    practice: length === 5 ? read('words_wordle_answers_5') : [],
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
export function profiles(size: number, kind: ListMatch, letter: string) {
  const lists = listDictionary(size);
  const include = (w: string) => matchesLetter(w, kind, letter);
  return {
    common: lists.common.filter(include),
    board: lists.board.filter(include),
    practice: lists.practice.filter(include),
  };
}
