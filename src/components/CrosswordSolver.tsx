import { useRef, useState } from 'react';
import { rankDictionary } from '@/lib/letter-puzzles';

const lengths = Array.from({ length: 14 }, (_, i) => i + 2);
const perPage = 30;

function parseCrossings(pattern: string, length: number, include: string, exclude: string) {
  const slots = pattern.replace(/\s/g, '').toLowerCase().replace(/[?.]/g, '_') || '_'.repeat(length);
  if (!/^[a-z_]{2,15}$/.test(slots)) throw new Error('Enter 2–15 positions using A–Z and one _ or ? per unknown letter.');
  const required = include.toLowerCase().replace(/[\s,]/g, '');
  const omitted = exclude.toLowerCase().replace(/[\s,]/g, '');
  if (/[^a-z]/.test(required + omitted)) throw new Error('Use A–Z in the letter filters.');
  if (required.length > slots.length) throw new Error('There are more required letters than squares.');
  if ([...omitted].some(c => slots.includes(c) || required.includes(c))) {
    throw new Error('A required letter is also excluded. Check your crossing letters and filters.');
  }
  // Positive counts refer to the entire answer, including known positions.
  const minimum = new Map<string, number>();
  for (const c of required) minimum.set(c, (minimum.get(c) ?? 0) + 1);
  const fixed = [...slots].map((c, i) => ({ c, i })).filter(({ c }) => c !== '_');
  const forbidden = [...new Set(omitted)];
  return {
    length: slots.length,
    matches(word: string) {
      if (word.length !== slots.length || fixed.some(({ c, i }) => word[i] !== c)) return false;
      if (forbidden.some(c => word.includes(c))) return false;
      for (const [c, count] of minimum) {
        if (word.split(c).length - 1 < count) return false;
      }
      return true;
    },
  };
}

async function loadWords(size: number, signal: AbortSignal) {
  async function get(prefix: string): Promise<string[]> {
    const response = await fetch(`/data/words_${prefix}${size}.json`, { signal });
    if (!response.ok) throw new Error('Word list unavailable');
    const words = await response.json();
    if (!Array.isArray(words)) throw new Error('Invalid word list');
    return words;
  }
  const [common, all] = await Promise.all([get('common_'), get('')]);
  return rankDictionary(common, all);
}

export default function CrosswordSolver() {
  const [pattern, setPattern] = useState('');
  const [length, setLength] = useState(5);
  const [include, setInclude] = useState('');
  const [exclude, setExclude] = useState('');
  const [results, setResults] = useState<string[] | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const request = useRef<AbortController | null>(null);
  const dictionary = useRef(new Map<number, string[]>());
  const patternLength = pattern.replace(/\s/g, '').length;
  const pages = Math.ceil((results?.length ?? 0) / perPage);

  function clearResults() {
    request.current?.abort();
    setLoading(false);
    setPage(0);
    setResults(null);
    setError('');
    setCopyStatus('');
  }

  async function solve() {
    clearResults();
    let query: ReturnType<typeof parseCrossings>;
    try {
      query = parseCrossings(pattern, length, include, exclude);
    } catch (e) {
      setError((e as Error).message);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setLoading(true);
    try {
      const words = dictionary.current.get(query.length) ?? await loadWords(query.length, signal);
      if (signal.aborted) return;
      dictionary.current.set(query.length, words);
      setResults(words.filter(query.matches));
    } catch {
      if (!signal.aborted) setError('Could not load the English word list. Please try again.');
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }

  async function copyResults() {
    if (!results?.length) return;
    const active = request.current;
    try {
      await navigator.clipboard.writeText(results.join('\n'));
      if (active === request.current && !active?.signal.aborted) setCopyStatus('Copied');
    } catch {
      if (active === request.current && !active?.signal.aborted) setCopyStatus('Copy unavailable');
    }
  }

  return (
    <div className="crossword-solver">
      <form className="tool-form-row" autoComplete="off" onSubmit={e => { e.preventDefault(); void solve(); }}>
        <div className="grid sm:grid-cols-3 gap-3">
          <label className="sm:col-span-2 min-w-0 text-sm font-medium" htmlFor="crossword-pattern">
            Letter pattern
            <input id="crossword-pattern" className="input-lg block mt-1" type="text" value={pattern}
              onChange={e => { setPattern(e.target.value); clearResults(); }} spellCheck={false}
              placeholder="e.g. _A__E" autoCapitalize="characters" />
          </label>
          <label className="min-w-0 text-sm font-medium" htmlFor="word-length">
            Word length
            <select id="word-length" value={patternLength || length} disabled={patternLength > 0}
              className="input-lg block mt-1" onChange={e => { setLength(Number(e.target.value)); clearResults(); }}>
              {patternLength > 0 && !lengths.includes(patternLength) && <option value={patternLength}>2–15 only</option>}
              {lengths.map(n => <option key={n} value={n}>{n} letters</option>)}
            </select>
          </label>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          The pattern sets the length. Leave it empty to choose a length instead.
        </p>
        <div className="grid sm:grid-cols-2 gap-3 mt-4">
          <label className="min-w-0 text-sm font-medium" htmlFor="include-letters">
            Include letters
            <input className="input-lg block mt-1" id="include-letters" type="text" value={include}
              onChange={e => { setInclude(e.target.value); clearResults(); }} spellCheck={false} placeholder="PP for two Ps" />
          </label>
          <label className="min-w-0 text-sm font-medium" htmlFor="exclude-letters">
            Exclude letters
            <input className="input-lg block mt-1" id="exclude-letters" type="text" value={exclude}
              onChange={e => { setExclude(e.target.value); clearResults(); }} spellCheck={false} placeholder="e.g. R S" />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button className="btn btn-primary grow" type="submit" disabled={loading}>{loading ? 'Searching…' : 'Find Words'}</button>
          <button className="btn" type="button" onClick={() => {
            clearResults(); setPattern(''); setInclude(''); setExclude(''); setLength(5);
          }}>Reset</button>
        </div>
        {error && <p className="mt-3 font-semibold text-sm" role="alert">{error}</p>}
      </form>

      {results && (
        <section className="mt-5">
          <div className="flex gap-3 flex-wrap items-center justify-between mb-3">
            <h2 className="tool-results-title font-bold" role="status">
              {results.length.toLocaleString('en-US')} {results.length === 1 ? 'word' : 'words'} found
            </h2>
            {results.length > 0 && <button className="btn" type="button" onClick={copyResults}>{copyStatus || 'Copy all'}</button>}
          </div>
          {results.length === 0 ? (
            <p className="tool-empty-state">Try replacing an uncertain crossing with ? or removing a letter filter.</p>
          ) : (
            <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 list-none p-0">
              {results.slice(page * perPage, (page + 1) * perPage).map(word => (
                <li key={word} className="tool-result-card rounded-lg border border-border bg-muted text-center p-2 font-medium break-all">{word}</li>
              ))}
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
      )}
    </div>
  );
}
