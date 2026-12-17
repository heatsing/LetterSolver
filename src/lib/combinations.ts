// Only these hand-reviewed combinations have pages. Other clues stay in the finder.
export const combinations = [
  { letters: 'be', kind: 'start', label: 'Starting with BE', path: '/5-letter-words-starting-with/be/' },
  { letters: 'eg', kind: 'include', label: 'With E and G', path: '/5-letter-words-with-e-and-g/' },
  { letters: 'eu', kind: 'include', label: 'With E and U', path: '/5-letter-words-with-e-and-u/' },
  { letters: 'gu', kind: 'include', label: 'With G and U', path: '/5-letter-words-with-g-and-u/' },
  { letters: 'egu', kind: 'include', label: 'With E, G and U', path: '/5-letter-words-with-e-g-and-u/' },
] as const;

export type Combination = typeof combinations[number];
