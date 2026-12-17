export type Puzzle = 'anagram' | 'hangman' | 'jumble';

export interface Clue {
  mode: Puzzle;
  letters: string;
  misses: string;
}

export function parseClues(mode: Puzzle, input: string, missed = ''): Clue[] {
  const groups = mode === 'jumble' ? input.trim().split(/[\s,]+/).filter(Boolean) : [input.replace(/\s/g, '')];
  if (!groups.length || !groups[0]) {
    throw new Error(mode === 'hangman' ? 'Enter the pattern, including each blank.' : 'Enter some letters to get started.');
  }
  if (groups.length > 6) throw new Error('Solve up to six groups at a time.');
  const misses = mode === 'hangman' ? missed.replace(/[\s,]+/g, '') : '';
  if (/[^a-z]/i.test(misses)) throw new Error('Use A–Z for missed guesses.');
  return groups.map(group => {
    if (mode === 'hangman') {
      if (/[^a-z_?]/i.test(group)) throw new Error('Use A–Z for revealed letters and _ or ? for each empty space.');
      if ([...misses.toLowerCase()].some(c => group.toLowerCase().includes(c))) {
        throw new Error('A revealed letter is also in your missed guesses. Remove it from one field.');
      }
    } else if (mode === 'anagram') {
      if (/[^a-z?]/i.test(group)) throw new Error('Enter only letters A–Z, spaces and ? for blanks.');
      if ((group.match(/\?/g) || []).length > 3) throw new Error('Use up to three ? blanks.');
    } else if (/[^a-z]/i.test(group)) {
      throw new Error('Use A–Z and separate the groups with commas or spaces.');
    }
    if (group.length < 2 || group.length > 15) {
      throw new Error(mode === 'jumble' ? 'Each group must have 2–15 letters.' : 'Enter 2–15 letters, counting each blank once.');
    }
    return { mode, letters: group.toLowerCase().replace(/\?/g, '_'), misses: misses.toLowerCase() };
  });
}

export function matchClue({ mode, letters, misses }: Clue, words: string[]): string[] {
  if (mode === 'hangman') {
    // Every occurrence of a guessed letter is visible on the board.
    const ruledOut = new Set(letters + misses);
    return words.filter(word => {
      if (word.length !== letters.length) return false;
      for (let i = 0; i < letters.length; i++) {
        if (letters[i] === '_' ? ruledOut.has(word[i]) : letters[i] !== word[i]) return false;
      }
      return true;
    });
  }

  // Each occurrence needs a separate position. Equal lengths make leftover
  // positions correspond exactly to blanks, even with repeated letters.
  const required = [...letters.replaceAll('_', '')];
  return words.filter(word => {
    if (word.length !== letters.length || (mode === 'anagram' && word === letters)) return false;
    let rest = word;
    for (const letter of required) {
      const i = rest.indexOf(letter);
      if (i === -1) return false;
      rest = rest.slice(0, i) + rest.slice(i + 1);
    }
    return true;
  });
}

export function nextGuess(pattern: string, matches: string[]) {
  const counts = new Map<string, number>();
  for (const word of matches) {
    for (const c of new Set(word)) {
      if (!pattern.includes(c)) counts.set(c, (counts.get(c) ?? 0) + 1);
    }
  }
  return [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b))[0];
}

export function rankDictionary(common: string[], broad: string[]): string[] {
  // Stick to the full dictionary's inventory even if cached files differ.
  const remaining = new Set(broad);
  const first = common.filter(w => remaining.delete(w));
  return [...first, ...remaining];
}
