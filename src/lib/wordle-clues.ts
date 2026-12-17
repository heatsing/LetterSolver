export type ClueColor = "green" | "yellow" | "gray";

export interface WordleClue {
  letters: string; // Five positions. Underscores are unknown.
  colors: ClueColor[];
}

export const wordleDictionaries = {
  strict: { name: "Common candidates", url: "/data/words_wordle_answers_5.json" },
  wide: { name: "Broader word list", url: "/data/words_wordle_5.json" },
} as const;
export type WordleMode = keyof typeof wordleDictionaries;

export async function loadWordleWords(mode: WordleMode, signal: AbortSignal): Promise<string[]> {
  const response = await fetch(wordleDictionaries[mode].url, { signal });
  if (!response.ok) throw new Error("Could not fetch word list");
  const words: unknown = await response.json();
  if (!Array.isArray(words) || !words.length ||
      !words.every(word => typeof word === "string" && /^[a-z]{5}$/.test(word))) {
    throw new Error("Invalid word list");
  }
  return words;
}

// Account for exact matches first. Remaining copies can only satisfy one
// misplaced letter each, from left to right. A gray duplicate can coexist
// with a green or yellow copy in the same guess.
function matchesClue(word: string, { letters, colors }: WordleClue) {
  let available = "";
  for (let i = 0; i < 5; i++) {
    if (letters[i] !== "_" && (word[i] === letters[i]) !== (colors[i] === "green")) {
      return false;
    }
    if (word[i] !== letters[i]) available += word[i];
  }
  for (let i = 0; i < 5; i++) {
    if (letters[i] === "_" || colors[i] === "green") continue;
    const found = available.includes(letters[i]);
    if (found !== (colors[i] === "yellow")) return false;
    if (found) available = available.replace(letters[i], "");
  }
  return true;
}

export function solveWordleClues(
  words: readonly string[],
  clues: readonly WordleClue[],
  include = "",
  exclude = ""
): string[] {
  const required = [...include.toLowerCase()];
  const forbidden = [...new Set(exclude.toLowerCase())];
  const rows = clues.map(clue => ({ ...clue, letters: clue.letters.toLowerCase() }));
  // The dictionary already lists familiar words first. Preserve that order.
  return words.filter(word => {
    if (word.length !== 5 || forbidden.some(letter => word.includes(letter))) return false;
    let available = word;
    for (const letter of required) {
      if (!available.includes(letter)) return false;
      available = available.replace(letter, "");
    }
    return rows.every(row => matchesClue(word, row));
  });
}
