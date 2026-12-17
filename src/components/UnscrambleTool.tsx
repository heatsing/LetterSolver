import { useState, useCallback, useRef, useEffect } from 'react';
import type { UnscrambleResult, UnscrambleOptions } from '@/lib/unscramble';
import { unscramble } from '@/lib/unscramble';

const MIN_LEN = 2;
const MAX_LEN = 15;
const LENGTHS = Array.from({ length: MAX_LEN - MIN_LEN + 1 }, (_, i) => i + MIN_LEN);

function loadWordsByLength(len: number): Promise<string[]> {
  return fetch(`/data/words_${len}.json`).then((response) => {
    if (!response.ok) throw new Error('Dictionary unavailable');
    return response.json();
  });
}

function groupByLength(results: UnscrambleResult[]): Map<number, UnscrambleResult[]> {
  const map = new Map<number, UnscrambleResult[]>();
  for (const r of results) {
    const list = map.get(r.length) ?? [];
    list.push(r);
    map.set(r.length, list);
  }
  return map;
}

export default function UnscrambleTool() {
  const [input, setInput] = useState('');
  const [results, setResults] = useState<UnscrambleResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [minLength, setMinLength] = useState(MIN_LEN);
  const [maxLength, setMaxLength] = useState(MAX_LEN);
  const [sortBy, setSortBy] = useState<UnscrambleOptions['sortBy']>('score');
  const [sortDir, setSortDir] = useState<UnscrambleOptions['sortDir']>('desc');
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const [error, setError] = useState(false);
  const requestId = useRef(0);

  const search = useCallback(async (value: string) => {
    const id = ++requestId.current;
    const letters = value.toLowerCase().replace(/[^a-z]/g, '').slice(0, MAX_LEN);
    setSearched(true);
    setResults([]);
    setError(false);
    setLoading(true);
    try {
      const lengths = LENGTHS.filter(n => n >= minLength && n <= maxLength && n <= letters.length);
      const lists = await Promise.all(lengths.map(loadWordsByLength));
      if (id !== requestId.current) return;
      setResults(unscramble(letters, lists.flat(), { minLength, maxLength, sortBy, sortDir }));
    } catch {
      if (id === requestId.current) setError(true);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [minLength, maxLength, sortBy, sortDir]);

  const runSearch = () => search(input);
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const url = new URL(window.location.href);
    const letters = new URLSearchParams(url.hash.slice(1)).get('letters') ?? url.searchParams.get('q');
    if (letters && /^[a-z]{2,15}$/i.test(letters)) {
      const word = letters.toLowerCase();
      // Keep old shared ?q= links usable while sharing one canonical server URL.
      url.searchParams.delete('q');
      url.hash = 'letters=' + word;
      window.history.replaceState(window.history.state, '', url);
      setInput(word);
      void search(word);
    } else {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [search]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runSearch();
    }
  };

  const copyResults = () => {
    const text = results.map((r) => r.word).join('\n');
    if (text) {
      navigator.clipboard.writeText(text).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    }
  };

  const clearAll = () => {
    ++requestId.current;
    setLoading(false);
    setError(false);
    if (window.location.hash.startsWith('#letters=')) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
    setInput('');
    setResults([]);
    setSearched(false);
    inputRef.current?.focus();
  };

  const grouped = groupByLength(results);

  return (
    <div className="unscramble-tool">
      <div className="tool-form-row mb-5 flex gap-3 flex-wrap items-end">
        <div className="flex-1 min-w-[200px]">
          <label htmlFor="letters" className="block text-sm font-medium text-foreground mb-1">Letters</label>
          <input
            id="letters"
            ref={inputRef}
            type="text"
            className="input-lg"
            placeholder="e.g. abcdefg"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            maxLength={15}
            autoComplete="off"
            aria-label="Letters to unscramble"
          />
        </div>
        <button type="button" className="btn btn-primary flex items-center gap-2" onClick={runSearch} disabled={loading}>
          {loading && <span className="spinner" />}
          {loading ? 'Searching…' : 'Unscramble'}
        </button>
        <button type="button" className="btn" onClick={clearAll}>Clear</button>
      </div>
      <div className="tool-filter-row mb-5 flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <span>Min length</span>
          <select value={minLength} onChange={(e) => setMinLength(Number(e.target.value))} className="input w-20">
            {LENGTHS.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <span>Max length</span>
          <select value={maxLength} onChange={(e) => setMaxLength(Number(e.target.value))} className="input w-20">
            {LENGTHS.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <span>Sort</span>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as UnscrambleOptions['sortBy'])} className="input w-28">
            <option value="score">Score</option>
            <option value="length">Length</option>
            <option value="alpha">A–Z</option>
          </select>
        </label>
        <select value={sortDir} onChange={(e) => setSortDir(e.target.value as UnscrambleOptions['sortDir'])} className="input w-24">
          <option value="desc">Desc</option>
          <option value="asc">Asc</option>
        </select>
      </div>
      {searched && (
        <div className="mb-8">
          <div className="tool-results-head flex items-center justify-between mb-4">
            <h2 className="tool-results-title text-2xl font-bold">Results ({results.length} word{results.length !== 1 ? 's' : ''})</h2>
            {results.length > 0 && (
              <button type="button" className="btn" onClick={copyResults}>{copied ? 'Copied!' : 'Copy all'}</button>
            )}
          </div>
          {error && <p role="alert">Couldn’t load the word list. Please try again.</p>}
          {results.length === 0 && !loading && !error && (
            <p className="tool-empty-state text-muted-foreground">No words found for these letters. Try different letters or length range.</p>
          )}
          {results.length > 0 && (
            <div className="grid gap-6 fade-in">
              {Array.from(grouped.entries())
                .sort((a, b) => b[0] - a[0])
                .map(([len, words]) => (
                  <div key={len}>
                    <div className="flex items-center gap-3 mb-3">
                      <h3 className="tool-group-title text-sm font-semibold text-muted-foreground uppercase tracking-wider">{len} letter{len !== 1 ? 's' : ''}</h3>
                      <span className="text-xs bg-primary/10 text-primary font-semibold px-2 py-0.5 rounded-full">{words.length}</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                      {words.map((r) => (
                        <div key={r.word} className="result-card tool-result-card p-3 rounded-lg border border-border bg-card cursor-pointer text-center font-medium text-foreground" title={`Score: ${r.score}`}>
                          {r.word}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
