import { useRef, useState } from 'react';
import { matchClue, nextGuess, parseClues, rankDictionary, type Clue, type Puzzle } from '@/lib/letter-puzzles';

const prompts = {
  anagram: { label: 'Letters to rearrange', example: 'LISTEN', action: 'Find anagrams', empty: 'Check the letters or replace a missing letter with ?.' },
  hangman: { label: 'Word pattern', example: '_A__E', action: 'Find matches', empty: 'Check the blank positions and your list of missed guesses.' },
  jumble: { label: 'Scrambled groups', example: 'DNIK EDARB TONSE', action: 'Solve groups', empty: 'Check that all letters in this group belong together.' },
};

async function getWords(size: number, signal: AbortSignal) {
  async function load(prefix: string) {
    const response = await fetch(`/data/words_${prefix}${size}.json`, { signal });
    if (!response.ok) throw new Error('List unavailable');
    const data: string[] = await response.json();
    if (!Array.isArray(data)) throw new Error('Invalid list');
    return data;
  }
  const [common, broad] = await Promise.all([load('common_'), load('')]);
  return rankDictionary(common, broad);
}

interface Result {
  clue: Clue;
  words: string[];
  guess?: [string, number];
}

const perPage = 30;

function Matches({ result, index }: { result: Result; index: number }) {
  const [page, setPage] = useState(0);
  const { clue, words, guess } = result;
  const pages = Math.ceil(words.length / perPage);
  const count = words.length.toLocaleString('en-US');
  return (
    <section className="mt-5 border-t border-border pt-4">
      <h2 className="text-base font-semibold break-words">
        {clue.mode === 'jumble' && `Group ${index + 1} · `}
        {clue.letters.toUpperCase()} · {count} {words.length === 1 ? 'match' : 'matches'}
      </h2>
      {guess && (
        <p className="mt-2 text-sm">
          Try <strong>{guess[0].toUpperCase()}</strong> next. It appears in {guess[1].toLocaleString('en-US')} of {count} matching words.
        </p>
      )}
      {!words.length ? (
        <p className="tool-empty-state mt-3">{prompts[clue.mode].empty}</p>
      ) : (
        <ul className="mt-3 grid gap-2 grid-cols-2 sm:grid-cols-3 md:grid-cols-5 list-none p-0">
          {words.slice(page * perPage, (page + 1) * perPage).map(word =>
            <li key={word} className="p-2 rounded-lg bg-muted border border-border font-medium text-center break-all">{word}</li>
          )}
        </ul>
      )}
      {pages > 1 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
          <button type="button" className="btn" disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
          <span role="status">Page {page + 1} of {pages}</span>
          <button type="button" className="btn" disabled={page + 1 === pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </section>
  );
}

export default function LetterPuzzleSolver({ mode }: { mode: Puzzle }) {
  const prompt = prompts[mode];
  const [letters, setLetters] = useState('');
  const [misses, setMisses] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const request = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const cache = useRef(new Map<number, string[]>());

  function clearResults() {
    request.current?.abort();
    setResults([]);
    setError('');
    setLoading(false);
  }

  async function solve(text: string, missed: string) {
    clearResults();
    let clues: Clue[];
    try {
      clues = parseClues(mode, text, missed);
    } catch (error) {
      setError((error as Error).message);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setLoading(true);
    try {
      const lengths = new Set(clues.map(c => c.letters.length));
      await Promise.all([...lengths].map(async size => {
        if (cache.current.has(size)) return;
        const dictionary = await getWords(size, signal);
        if (!signal.aborted) cache.current.set(size, dictionary);
      }));
      if (signal.aborted) return;
      setResults(clues.map(clue => {
        const words = matchClue(clue, cache.current.get(clue.letters.length)!);
        const guess = mode === 'hangman' && words.length > 1 ? nextGuess(clue.letters, words) : undefined;
        return { clue, words, guess };
      }));
    } catch {
      if (!signal.aborted) setError('The English word list could not load. Please try again.');
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }

  return (
    <form onSubmit={event => { event.preventDefault(); void solve(letters, misses); }} autoComplete="off" data-puzzle={mode}>
      <div className="tool-form-row flex flex-wrap items-end gap-3">
        <label className="min-w-0 basis-full sm:basis-52 grow text-sm font-medium">
          {prompt.label}
          <input className="input-lg block mt-1" ref={input} type="text" name="letters" value={letters}
            placeholder={prompt.example} spellCheck={false} autoCapitalize="characters"
            onChange={event => { setLetters(event.target.value); clearResults(); }} />
        </label>
        {mode === 'hangman' && (
          <label className="min-w-0 basis-full sm:basis-44 grow text-sm font-medium">
            Missed letters (optional)
            <input className="input-lg block mt-1" type="text" name="misses" placeholder="S T" value={misses}
              spellCheck={false} autoCapitalize="characters" onChange={event => { setMisses(event.target.value); clearResults(); }} />
          </label>
        )}
        <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Searching…' : prompt.action}</button>
        <button className="btn" type="button" onClick={() => {
          clearResults(); setLetters(''); setMisses(''); input.current?.focus();
        }}>Clear</button>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        <button type="button" className="underline underline-offset-2 font-medium text-primary cursor-pointer"
          onClick={() => {
            const missed = mode === 'hangman' ? 'S T' : '';
            setLetters(prompt.example); setMisses(missed); void solve(prompt.example, missed);
          }}>
          Try {prompt.example}{mode === 'hangman' && ' without S or T'}
        </button>
        {' · '}English word list, common words first
      </p>
      {error && <p role="alert" className="mt-3 text-sm font-semibold">{error}</p>}
      <div role="status" className="sr-only">
        {loading ? 'Searching' : results.map(r => `${r.clue.letters} has ${r.words.length} matches.`).join(' ')}
      </div>
      {results.map((result, i) => <Matches key={i + result.clue.letters + result.clue.misses} result={result} index={i} />)}
    </form>
  );
}
