// English base tile values, A–Z. Blanks, board bonuses and bingo bonuses are separate.
export type TileGame = 'scrabble' | 'wwf' | 'wordfeud';
const points: Record<TileGame, number[]> = {
  scrabble: [1,3,3,2,1,4,2,4,1,8,5,1,3,1,1,3,10,1,1,1,1,4,4,8,4,10],
  wwf:      [1,4,4,2,1,4,3,3,1,10,5,2,4,2,1,4,10,1,1,1,2,5,4,8,3,10],
  wordfeud: [1,4,4,2,1,4,3,4,1,10,5,1,3,1,1,4,10,1,1,1,2,4,4,8,4,10],
};
// Individually checked with https://scrabble.merriam.com/finder/<word>.
// Keep this supplement out of the unmodified ENABLE1 lookup.
export const scrabbleExtras: string[] = ['da','ew','fe','gi','ki','oi','ok','po','qi','te','za','qis','zas'];

export function getScrabbleScore(word: string): number {
  let total = 0;
  for (const letter of word.toLowerCase()) total += points.scrabble[letter.charCodeAt(0) - 97] ?? 0;
  return total;
}

// Each tile can only be spent once. Use real tiles before zero-point blanks.
export function getRackScore(word: string, letters: string, game: TileGame = 'scrabble'): number {
  let available = letters.toLowerCase();
  if (word.length > available.length) return -1;
  let total = 0;
  for (const char of word.toLowerCase()) {
    let i = available.indexOf(char);
    if (i === -1) {
      i = available.indexOf('?');
      if (i === -1) return -1;
    } else {
      total += points[game][char.charCodeAt(0) - 97] ?? 0;
    }
    available = available.slice(0, i) + available.slice(i + 1);
  }
  return total;
}

export interface UnscrambleResult {
  word: string;
  score: number;
  length: number;
}

export interface UnscrambleOptions {
  minLength?: number;
  maxLength?: number;
  sortBy?: 'score' | 'length' | 'alpha';
  sortDir?: 'asc' | 'desc';
  game?: TileGame;
  exact?: boolean;
  pattern?: string;
  starts?: string;
  ends?: string;
  contains?: string;
}

export function unscramble(letters: string, wordList: string[], options: UnscrambleOptions = {}): UnscrambleResult[] {
  const rack = letters.toLowerCase().replace(/[^a-z?]/g, '');
  const pattern = (options.pattern || '').toLowerCase().replace(/[^a-z?_]/g, '').replace(/[?_]/g, '.');
  if (!rack && !pattern) return [];
  const constraint = pattern ? new RegExp('^' + pattern + '$') : null;
  const { minLength = 2, maxLength = 15, sortBy = 'score', sortDir = 'desc', game = 'scrabble' } = options;
  const results: UnscrambleResult[] = [];
  for (const word of wordList) {
    if (word.length < minLength || word.length > maxLength || (rack && options.exact && word.length !== rack.length)) continue;
    if ((options.starts && !word.startsWith(options.starts)) || (options.ends && !word.endsWith(options.ends)) ||
        (options.contains && !word.includes(options.contains)) || (constraint && !constraint.test(word))) continue;
    const score = rack ? getRackScore(word, rack, game) : getScrabbleScore(word);
    if (score >= 0) results.push({ word, score, length: word.length });
  }
  const direction = sortDir === 'asc' ? 1 : -1;
  return results.sort((a,b) => direction * (sortBy === 'alpha' ? a.word.localeCompare(b.word) : a[sortBy] - b[sortBy]));
}
