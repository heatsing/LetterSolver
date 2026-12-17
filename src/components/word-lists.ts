export const alphabet = Array.from('abcdefghijklmnopqrstuvwxyz');
export const wordLengths = [2, 3, 4, 5, 6, 7, 8, 9, 10];
export type WordMatch = 'start' | 'end' | 'contain';

export type ListMatch = WordMatch | 'include';

// A repeated clue requires another occurrence, even when the two letters are separated.
export function includesLetters(word: string, required: string) {
  for (let i = 0; i < required.length; i++) {
    const char = required[i];
    let at = word.indexOf(char);
    for (let j = 0; at >= 0 && j < i; j++) {
      if (required[j] === char) at = word.indexOf(char, at + 1);
    }
    if (at === -1) return false;
  }
  return true;
}

export function matchesLetter(word: string, kind: ListMatch, letter: string) {
  if (kind === 'include') return includesLetters(word, letter);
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

export const clueFields = ['pattern', 'starts', 'ends', 'contains', 'includes'] as const;
export type ClueField = typeof clueFields[number];

// Share a single filter without minting search-result URLs or carrying arbitrary user data.
export function readClue(hash: string, length: number) {
  const match = /^#([a-z]+)=([a-z]+)$/i.exec(hash);
  if (!match || !clueFields.includes(match[1] as ClueField) || match[2].length > length) return null;
  return { [match[1]]: match[2].toUpperCase() };
}
