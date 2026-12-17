export const headerWordSolvers = [
  { name: 'NYT Crossplay Solver', href: '/nyt-crossplay-solver/' },
  { name: 'Wordle Solver', href: '/wordle-solver/' },
  { name: 'Word Unscramble', href: '/unscramble/' },
  { name: 'Word Scramble Solver', href: '/word-scramble/' },
  { name: 'Anagram Solver', href: '/anagram-solver/' },
  { name: 'Scrabble Solver', href: '/scrabble/' },
  { name: 'Crossword Solver', href: '/crossword-solver/' },
] as const;

export const headerWordLists = [
  { name: 'Words Start With', href: '/words-start-with/' },
  { name: 'Words With', href: '/words-with-letters/' },
  { name: 'Words Ending In', href: '/words-ending-in/' },
  { name: 'Words By Length', href: '/words-by-length/' },
] as const;

export type HeaderDailyHint = { name: string; subtitle: string; href: string };

export const headerDailyGameHints: HeaderDailyHint[] = [
  { name: 'Play Wordle', subtitle: 'Daily puzzle', href: '/play-wordle/' },
  { name: 'Wordle Unlimited', subtitle: 'Practice rounds', href: '/wordle-unlimited/' },
  { name: 'Wordle Guide', subtitle: 'How to play', href: '/wordle/' },
  { name: 'NYT Crossplay Solver', subtitle: 'Rack and board', href: '/nyt-crossplay-solver/' },
  { name: 'Words With Friends', subtitle: 'Find words', href: '/words-with-friends/' },
  { name: 'Jumble Solver', subtitle: 'Rearrange letters', href: '/jumble-solver/' },
  { name: 'Wordscapes', subtitle: 'Puzzle helper', href: '/wordscapes/' },
  { name: 'Word Cookies', subtitle: 'Puzzle helper', href: '/word-cookies/' },
];

export const headerDailyGameHintsMoreHref = '/#word-tools';

export const wordFinders = [
  { name: 'Word Unscrambler', href: '/word-unscrambler/' },
  { name: 'Anagram Solver', href: '/anagram-solver/' },
  { name: 'Scrabble Word Finder', href: '/scrabble/' },
  { name: 'Scrabble Go', href: '/scrabble-go/' },
  { name: 'Words with Friends', href: '/words-with-friends/' },
  { name: 'Word Generator', href: '/word-generator/' },
  { name: 'Word Scramble Solver', href: '/word-scramble/' },
  { name: 'Boggle Solver', href: '/boggle-solver/' },
  { name: 'Word Finder', href: '/word-finder/' },
  { name: 'Descrambler', href: '/descrambler/' },
  { name: 'Unscramble', href: '/unscramble/' },
  { name: 'Text Twist', href: '/text-twist/' },
  { name: 'Word Search Solver', href: '/word-search-solver/' },
  { name: 'Hangman Solver', href: '/hangman-solver/' },
  { name: 'Letter Boxed Solver', href: '/letter-boxed-solver/' },
  { name: 'Crossword Solver', href: '/crossword-solver/' },
];

export const dailyGameHints = [
  { name: 'Wordle', href: '/wordle/' },
  { name: 'Play Wordle', href: '/play-wordle/' },
  { name: 'Wordle Unlimited', href: '/wordle-unlimited/' },
  { name: 'Wordle Solver', href: '/wordle-solver/' },
  { name: 'Jumble Solver', href: '/jumble-solver/' },
  { name: 'Wordscapes', href: '/wordscapes/' },
  { name: 'Word Cookies', href: '/word-cookies/' },
  { name: 'Wordfeud', href: '/wordfeud/' },
];

export const wordLists = [
  { name: 'Words by Length', href: '/words-by-length/' },
  { name: 'Words Start With', href: '/words-start-with/' },
  { name: 'Words With Letters', href: '/words-with-letters/' },
  { name: 'Words Ending In', href: '/words-ending-in/' },
];

export const wordsByLength = [
  { name: '10-Letter Words', href: '/ten-letter-words/' },
  { name: '9-Letter Words', href: '/nine-letter-words/' },
  { name: '8-Letter Words', href: '/eight-letter-words/' },
  { name: '7-Letter Words', href: '/seven-letter-words/' },
  { name: '6-Letter Words', href: '/six-letter-words/' },
  { name: '5-Letter Words', href: '/five-letter-words/' },
  { name: '4-Letter Words', href: '/four-letter-words/' },
  { name: '3-Letter Words', href: '/three-letter-words/' },
  { name: '2-Letter Words', href: '/two-letter-words/' },
];

export const legal = [
  { name: 'Privacy Policy', href: '/privacy-policy/' },
  { name: 'Terms of Service', href: '/terms/' },
  { name: 'About Us', href: '/about/' },
  { name: 'Contact', href: '/contact/' },
];
