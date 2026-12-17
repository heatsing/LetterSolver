export type GridKind = 'boggle' | 'search' | 'sides';
export interface GridMatch {
  word: string;
  path: number[];
}
export interface GridResult {
  rows: string[];
  matches: GridMatch[];
  missing?: string[];
  chain?: string[];
}

export const gridSamples = {
  boggle: 'CATS\nRIEN\nPLAY\nFORK',
  search: 'TRAIL\nRIKEN\nEEGAB\nEFSET\nRAEBR',
  sides: 'TUI\nHNO\nDRW\nEAB',
  targets: 'TIGER, BEAR, TREE, TRAIL',
};

export function parseGrid(value: string, kind: GridKind): string[] {
  if (/[^a-z\s,;/]/i.test(value)) throw new Error('Use A–Z letters and put each row on a new line.');
  let rows = value.trim().toLowerCase().split(/[\n,;/]+/).map(r => r.replace(/\s/g, '')).filter(Boolean);
  if (kind === 'sides') {
    const letters = rows.join('');
    if (rows.length === 1 && letters.length === 12) rows = letters.match(/.../g)!;
    if (rows.length !== 4 || rows.some(r => r.length !== 3)) {
      throw new Error('Enter four sides with three letters each.');
    }
    if (new Set(letters).size !== 12) throw new Error('Use 12 distinct letters. Check for repeated letters across sides.');
  } else if (kind === 'boggle') {
    const letters = rows.join('');
    if (rows.length === 1 && [9, 16, 25].includes(letters.length)) {
      const n = Math.sqrt(letters.length);
      rows = Array.from({ length: n }, (_, i) => letters.slice(i * n, (i + 1) * n));
    }
    if (![3, 4, 5].includes(rows.length) || rows.some(r => r.length !== rows.length)) {
      throw new Error('Use a 3×3, 4×4 or 5×5 grid. Enter a Qu tile as Q.');
    }
  } else {
    if (!rows.length || rows.some(r => r.length !== rows[0].length)) throw new Error('Enter a grid with the same number of letters in each row.');
    if (rows.length > 40 || rows[0].length > 40) throw new Error('Use up to 40 rows and 40 columns.');
  }
  return rows;
}

const directions = [[0,1], [0,-1], [1,0], [-1,0], [1,1], [-1,1], [1,-1], [-1,-1]];

export function straightSearch(rows: string[], value: string): GridResult {
  if (/[^a-z\s,;]+/i.test(value)) throw new Error('Separate your target words with spaces, commas or new lines. Use only A–Z letters.');
  const targets = [...new Set(value.trim().toLowerCase().split(/[\s,;]+/).filter(Boolean))];
  if (!targets.length || targets.length > 100 || targets.some(word => word.length > 40)) {
    throw new Error('Enter 1–100 words with up to 40 letters each.');
  }
  const width = rows[0].length;
  const matches: GridMatch[] = [];
  const missing: string[] = [];
  targets: for (const word of targets) {
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < width; c++) {
        if (rows[r][c] !== word[0]) continue;
        for (const [dr, dc] of directions) {
          let i = 1;
          while (i < word.length && rows[r + i * dr]?.[c + i * dc] === word[i]) i++;
          if (i === word.length) {
            const path = Array.from(word, (_, step) => (r + step * dr) * width + c + step * dc);
            matches.push({ word, path });
            continue targets;
          }
        }
      }
    }
    missing.push(word);
  }
  return { rows, matches, missing };
}

export function adjacentSearch(rows: string[], list: string[], qu = true, minimum = 3): GridResult {
  const width = rows.length;
  const cells = rows.join('');
  const starts: Record<string, number[]> = {};
  const neighbors = Array.from(cells, (letter, i) => {
    (starts[letter] ??= []).push(i);
    const result = [];
    for (const [dr, dc] of directions) {
      const r = Math.floor(i / width) + dr;
      const c = (i % width) + dc;
      if (rows[r]?.[c]) result.push(r * width + c);
    }
    return result;
  });
  const matches: GridMatch[] = [];
  // A route can visit each of the 25 cells at most once. Track used cells in a bit mask.
  function trace(tiles: string, i: number, used: number, path: number[]): boolean {
    path.push(i);
    if (path.length === tiles.length) return true;
    const needed = tiles[path.length];
    used |= 1 << i;
    for (const next of neighbors[i]) {
      if (cells[next] === needed && !(used & (1 << next)) && trace(tiles, next, used, path)) return true;
    }
    path.pop();
    return false;
  }
  for (const word of list) {
    if (word.length < minimum || !starts[word[0]] || (qu && /q(?!u)/.test(word))) continue;
    const tiles = qu ? word.replaceAll('qu', 'q') : word;
    if (tiles.length > cells.length) continue;
    // Reject impossible letter counts before exploring repeated-letter branches.
    let possible = true;
    for (let i = 0; i < tiles.length; i++) {
      const positions = starts[tiles[i]];
      if (!positions || (tiles.indexOf(tiles[i]) < i && tiles.split(tiles[i]).length - 1 > positions.length)) {
        possible = false;
        break;
      }
    }
    if (!possible) continue;
    const path: number[] = [];
    if (starts[tiles[0]].some(cell => trace(tiles, cell, 0, path))) matches.push({ word, path });
  }
  matches.sort((a,b) => b.word.length - a.word.length);
  return { rows, matches };
}

interface Move extends GridMatch { mask: number; end: number; coverage: number }

// Breadth first search over the letters covered and the last letter. Multiple
// spellings with the same coverage and endpoint require only one continuation.
function findChain(moves: Move[]): string[] {
  const byFirst = Array.from({ length: 12 }, () => [] as Move[]);
  for (const move of moves) byFirst[move.path[0]].push(move);
  const all = (1 << 12) - 1;
  const seen = new Uint8Array((all + 1) * 12);
  let frontier = [{ mask: 0, end: -1, chain: [] as string[] }];
  for (let depth = 1; depth <= 6 && frontier.length; depth++) {
    const next: typeof frontier = [];
    for (const state of frontier) {
      for (const move of state.end < 0 ? moves : byFirst[state.end]) {
        const mask = state.mask | move.mask;
        if (mask === all) return [...state.chain, move.word];
        const key = mask * 12 + move.end;
        if (depth < 6 && !seen[key]) {
          seen[key] = 1;
          next.push({ mask, end: move.end, chain: [...state.chain, move.word] });
        }
      }
    }
    frontier = next;
  }
  return [];
}

export function sideSearch(rows: string[], list: string[]): GridResult {
  const letters = rows.join('');
  const moves: Move[] = [];
  candidates: for (const word of list) {
    if (word.length < 3) continue;
    let lastSide = -1, mask = 0, coverage = 0;
    const path: number[] = [];
    for (const letter of word) {
      const index = letters.indexOf(letter);
      const side = Math.floor(index / 3);
      if (index < 0 || side === lastSide) continue candidates;
      lastSide = side;
      if (!(mask & (1 << index))) coverage++;
      mask |= 1 << index;
      path.push(index);
    }
    moves.push({ word, path, mask, end: path[path.length - 1], coverage });
  }
  moves.sort((a,b) => b.coverage - a.coverage);
  return { rows, matches: moves, chain: findChain(moves) };
}
