// Builds must be reproducible without depending on a third-party server.
// The original words_2..15 snapshots are the existing public word lists.
// See scripts/refresh-common.py and public/data/ATTRIBUTION.md for updates.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';

const dir = join(import.meta.dirname, '../public/data');
const raw = gunzipSync(readFileSync(join(dir, '../../data/enable1.txt.gz')));
if (createHash('sha256').update(raw).digest('hex') !== '3f16130220645692ed49c7134e24a18504c2ca55b3c012f7290e3e77c63b1a89') {
  throw new Error('Unexpected ENABLE1 source. Check data/enable1.txt.gz.');
}
const board: string[][] = Array.from({ length: 16 }, () => []);
for (const word of raw.toString('utf8').split(/\r?\n/)) {
  if (/^[a-z]{2,15}$/.test(word)) board[word.length].push(word);
}
function read(name: string): string[] {
  return JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8'));
}
function check(words: string[], n: number, profile: string) {
  if (!words.length || new Set(words).size !== words.length || words.some(w => w.length !== n || !/^[a-z]+$/.test(w))) {
    throw new Error('Bad or missing entries in ' + profile + ' length ' + n);
  }
}
const total = { extended: 0, common: 0, board: 0 };
for (let n = 2; n <= 15; n++) {
  const full = read('words_' + n);
  const common = read('words_common_' + n);
  check(full, n, 'extended');
  check(common, n, 'common');
  check(board[n], n, 'board');
  const all = new Set(full);
  const playable = new Set(board[n]);
  if (common.some(w => !all.has(w) || !playable.has(w))) throw new Error('Common word outside sources at length ' + n);
  if (n === 5) {
    const wide = read('words_wordle_5');
    const suggestions = read('words_wordle_answers_5');
    const wideSet = new Set(wide);
    check(wide, n, 'wide');
    check(suggestions, n, 'suggestions');
    if (wide.some(w => !all.has(w) || !playable.has(w)) || suggestions.some(w => !wideSet.has(w)) ||
        suggestions.length >= wide.length || wide.length >= full.length) throw new Error('Invalid five-letter profiles');
  }
  total.extended += full.length;
  total.common += common.length;
  total.board += board[n].length;
  writeFileSync(join(dir, 'words_board_' + n + '.json'), JSON.stringify(board[n]));
}
console.log('Verified dictionary sizes', total);
