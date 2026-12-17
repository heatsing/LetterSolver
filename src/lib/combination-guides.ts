export const combinationGuides = {
  be: {
    description: 'Find five-letter words starting with BE, from BEACH to BEGIN. Fill in another letter to compare endings or check where a repeated letter fits.',
    heading: 'What comes after BE?',
    advice: 'If the last two letters are CH, only the middle vowel is missing. If the word ends in Y, try a double consonant in the middle.',
    examples: [
      { pattern: 'BEG??', note: 'BEGIN and BEGUN differ only in the fourth letter. Try I or U there.' },
      { pattern: 'BE?CH', note: 'BEACH is a stretch of shore. BEECH is a tree. The clue tells you which vowel to use.' },
      { pattern: 'BE??Y', note: 'BELLY and BERRY both finish with a doubled consonant followed by Y.' },
    ],
  },
  eg: {
    description: 'Find five-letter words with E and G in any order. Compare the adjacent letters in LEGAL and TIGER with the separated pair in GREAT.',
    heading: 'Does E come before G?',
    advice: 'Start with the position of G. If it falls in the middle, try E on either side of it. If neither position works, leave a gap between the two letters.',
    examples: [
      { pattern: '?EG??', note: 'LEGAL and VEGAN put E directly before the middle G.' },
      { pattern: '??GE?', note: 'TIGER and PAGES keep G in the middle and move E to the fourth spot.' },
      { pattern: 'G?E??', note: 'GREAT and GREEN both put R between G and E. The second word doubles the vowel.' },
    ],
  },
  eu: {
    description: 'Browse five-letter words with E and U in any order. Try QUIET, DEBUT or JUICE to see how the two vowels fit around known letters.',
    heading: 'Where can U fit around E?',
    advice: 'A Q at the start gives you a good reason to try U next. With no Q in the word, test E in the second square or at the end.',
    examples: [
      { pattern: 'QU?E?', note: 'QUIET and QUEEN both have E in fourth place. The middle vowel changes from I to E.' },
      { pattern: '?E?U?', note: 'DEBUT and SETUP put a consonant between E and U.' },
      { pattern: '?U??E', note: 'JUICE and NURSE leave two letters between U and the final E.' },
    ],
  },
  gu: {
    description: 'Find five-letter words containing G and U in any order. Try a GU start like GUARD, an ending like TOUGH or a gap between the letters.',
    heading: 'Is G part of the opening or the ending?',
    advice: 'If H closes the word, try GH in the final two squares and put U just before it. A known first letter G suggests a different route through the list.',
    examples: [
      { pattern: 'GU???', note: 'GUARD and GUILD start with GU and take another vowel in third place.' },
      { pattern: '??UGH', note: 'ROUGH and TOUGH share the last four letters. A known first letter separates them.' },
      { pattern: '?U?G?', note: 'LUNGS and FUNGI fit when U comes first and N sits between U and G.' },
    ],
  },
  egu: {
    description: 'Find five-letter words with E, G and U in any order. Compare ROGUE with ROUGE, then place a known letter to narrow down the list.',
    heading: 'Which letter sits just before the final E?',
    advice: 'ROGUE and ROUGE use the same five letters. Look at the fourth square to tell them apart. If E belongs in the middle, try moving the whole GUE group to the front.',
    examples: [
      { pattern: '??GUE', note: 'ROGUE and VAGUE end in GUE, with U in fourth place.' },
      { pattern: '??UGE', note: 'ROUGE and GAUGE put G just before E. The second word also starts with G.' },
      { pattern: 'GUE??', note: 'GUESS and GUEST share the first four letters. Check whether the final square repeats S.' },
    ],
  },
} as const;
