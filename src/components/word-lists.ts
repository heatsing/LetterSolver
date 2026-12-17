export const alphabet = Array.from('abcdefghijklmnopqrstuvwxyz');
export const wordLengths = [2, 3, 4, 5, 6, 7, 8, 9, 10];
export type WordMatch = 'start' | 'end' | 'contain';

export function matchesLetter(word: string, kind: WordMatch, letter: string) {
  if (kind === 'start') return word.startsWith(letter);
  if (kind === 'end') return word.endsWith(letter);
  return word.includes(letter);
}

export function wordListPath(kind: WordMatch, letter: string, length?: number) {
  if (kind === 'contain') return `/${length}-letter-words-with-${letter}/`;
  if (!length) return `/${kind === 'start' ? 'words-start-with' : 'words-ending-in'}/${letter}/`;
  return `/${length}-letter-words-${kind === 'start' ? 'starting' : 'ending'}-with/${letter}/`;
}

export function listPaths() {
  return wordLengths.flatMap((length) => alphabet.map((letter) => ({
    params: { length: String(length), letter },
    props: { length, letter },
  })));
}

export function prioritize(words: string[], common: string[]) {
  const available = new Set(words);
  const top = common.filter(word => available.delete(word));
  return top.concat([...available]);
}

export function positionFilter(value: string, length: number) {
  const text = value.trim().toLowerCase();
  if (text.length > length || /[^a-z?_.]/.test(text)) return null;
  return new RegExp('^' + text.replace(/[?_]/g, '.') + '.'.repeat(length - text.length) + '$');
}
