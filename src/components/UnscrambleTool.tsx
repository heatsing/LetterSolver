import { useEffect, useRef, useState } from 'react';
import { scrabbleExtras, unscramble, type UnscrambleResult, type TileGame } from '@/lib/unscramble';

type Mode = 'general' | 'exact' | 'pattern' | 'wheel' | 'twist' | TileGame;
const titles = { scrabble: 'Scrabble', wwf: 'Words With Friends', wordfeud: 'Wordfeud' };
const lengths = Array.from({length: 14}, (_, i) => i + 2);
const size = 60;
const clean = (value: string) => value.trim().toLowerCase().replace(/\s/g, '');

export default function UnscrambleTool({ mode = 'general' }: { mode?: Mode }) {
  const game = mode in titles ? mode as TileGame : undefined;
  const wheel = mode === 'wheel' || mode === 'twist';
  const limit = game ? 2 : 3;
  const form = useRef<HTMLFormElement>(null);
  const request = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  function goToPage(page: number) {
    setPage(page);
    heading.current?.scrollIntoView({ block: 'start' });
  }
  const [results, setResults] = useState<UnscrambleResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState('');
  const [page, setPage] = useState(0);
  const [copy, setCopy] = useState('Copy all');

  function invalidate() {
    ++request.current;
    setLoading(false);
    setResults(null);
    setProblem('');
    setCopy('Copy all');
    setPage(0);
  }
  function clearLink() {
    if (location.hash.startsWith('#letters=')) history.replaceState(history.state, '', location.pathname + location.search);
  }
  async function search() {
    if (!form.current) return;
    invalidate();
    const id = request.current;
    const data = new FormData(form.current);
    const field = (key: string) => clean(String(data.get(key) || ''));
    const rack = field('letters');
    const board = field('board');
    const letters = rack + board;
    const exact = data.has('exact');
    const pattern = field('pattern');
    const starts = field('starts'), ends = field('ends'), contains = field('contains');
    const min = Number(field('min')), max = Number(field('max'));
    const profile = game ? 'board_' : field('dictionary') === 'common' ? 'common_' : '';
    if (!rack && !(mode === 'pattern' && pattern)) return setProblem(mode === 'pattern' ? 'Enter a word pattern or some letters.' : 'Enter your letters first.');
    if (!/^[a-z?]*$/.test(rack) || ![starts,ends,contains,board].every(value => /^[a-z]*$/.test(value))) return setProblem('Use A–Z. A ? in your rack stands for a blank tile.');
    if ((rack.match(/\?/g) || []).length > limit) return setProblem('Use at most ' + limit + ' blank tiles.');
    if (letters.length > 15) return setProblem('Use up to 15 letters in total.');
    if (pattern && !/^[a-z?_]{2,15}$/.test(pattern)) return setProblem('Use a pattern of 2–15 letters with ? or _ for gaps.');
    if (min > max) return setProblem('The minimum length exceeds the maximum.');
    const wanted = lengths.filter(n => n >= min && n <= max && (!pattern || pattern.length === n)
      && (!letters || n <= letters.length) && (!letters || !exact || n === letters.length));
    if (!wanted.length) return setProblem('Check your letter count, pattern and length limits.');
    setLoading(true);
    try {
      const lists = await Promise.all(wanted.map(async n => {
        const response = await fetch('/data/words_' + profile + n + '.json');
        if (!response.ok) throw new Error();
        const words: string[] = await response.json();
        if (!Array.isArray(words) || !words.length) throw new Error();
        return game === 'scrabble' ? words.concat(scrabbleExtras.filter(w => w.length === n)) : words;
      }));
      if (id !== request.current) return;
      const order = field('sort');
      const matches = unscramble(letters, lists.flat(), {
        exact, game, pattern, starts, ends, contains,
        sortBy: order === 'az' ? 'alpha' : order === 'points' ? 'score' : 'length',
        sortDir: order === 'az' ? 'asc' : 'desc',
      });
      setResults(matches);
    } catch {
      if (id === request.current) setProblem('Could not load the word list. Check your connection and try again.');
    } finally {
      if (id === request.current) setLoading(false);
    }
  }

  useEffect(() => {
    const open = () => {
      const url = new URL(window.location.href);
      const raw = new URLSearchParams(url.hash.slice(1)).get('letters') ?? url.searchParams.get('q');
      if (!raw || !/^[a-z]{2,15}$/i.test(raw) || !form.current) return;
      const value = raw.toLowerCase();
      url.searchParams.delete('q');
      url.hash = 'letters=' + value;
      history.replaceState(history.state, '', url);
      form.current.querySelector<HTMLInputElement>('#letters')!.value = value;
      void search();
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);

  const patternInput = <label>Word pattern{mode !== 'pattern' && ' (optional)'}
    <input name="pattern" className="input" placeholder="?R?NE" maxLength={15} autoComplete="off" />
  </label>;
  const offset = page * size;
  return <div className="unscramble-tool text-left" data-mode={mode}>
    <form ref={form} className="ls-lookup" autoComplete="off"
      onSubmit={e => {e.preventDefault(); void search();}}
      onInput={e => {invalidate(); if ((e.target as HTMLInputElement).name === 'letters') clearLink();}}
      onReset={() => {invalidate(); clearLink();}}>
      <div className="ls-fields">
        {mode === 'pattern' && patternInput}
        <label>{game ? 'Rack letters' : mode === 'pattern' ? 'Available letters (optional)' : wheel ? 'Puzzle letters' : 'Letters'}
          <input id="letters" name="letters" className="input" maxLength={15}
            placeholder={game ? 'TR?IN' : mode === 'pattern' ? 'CRANE' : 'LTSIEN'} autoCapitalize="none" spellCheck={false} />
        </label>
        {game ? <label>Board letters (optional)<input name="board" className="input" placeholder="Extra tiles" maxLength={15} /></label>
          : <label>Word list<select name="dictionary" defaultValue={wheel ? 'common' : 'extended'} className="input">
            <option value="common">Common English</option><option value="extended">Extended English</option>
          </select></label>}
        {wheel && patternInput}
      </div>
      <p className="text-sm text-muted-foreground my-2">Use ? for up to {limit} blank tiles.{game ? ' Board letters add available tiles without fixing their position.' : wheel ? ' Use ? or _ for gaps in a pattern.' : ''}</p>
      <div className="ls-fields">
        <label>Min length<select name="min" className="input" defaultValue={wheel ? 3 : 2}>{lengths.map(n => <option key={n}>{n}</option>)}</select></label>
        <label>Max length<select name="max" className="input" defaultValue={15}>{lengths.map(n => <option key={n}>{n}</option>)}</select></label>
        <label>Sort by<select className="input" name="sort" defaultValue={game ? 'points' : 'length'}>
          <option value="length">Longest first</option><option value="az">A–Z</option><option value="points">{game ? titles[game] : 'Scrabble'} points</option>
        </select></label>
      </div>
      <details className="mt-3"><summary className="cursor-pointer font-semibold">More filters</summary>
        <div className="ls-fields mt-2">
          {!game && !wheel && mode !== 'pattern' && patternInput}
          <label>Starts with<input name="starts" className="input" maxLength={15} /></label>
          <label>Ends with<input name="ends" className="input" maxLength={15} /></label>
          <label>Contains<input name="contains" className="input" maxLength={15} /></label>
        </div>
      </details>
      <label className="flex gap-2 items-center py-3"><input type="checkbox" name="exact" defaultChecked={mode === 'exact'} /> Use all letters</label>
      <div className="flex gap-3 flex-wrap">
        <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Searching…' : game || wheel || mode === 'pattern' ? 'Find words' : 'Unscramble'}</button>
        <button type="reset" className="btn">Clear</button>
      </div>
    </form>
    <div className="text-sm text-muted-foreground mt-3">
      {game ? <>ENABLE1{game === 'scrabble' ? ' + 13 checked additions' : ''} · {titles[game]} base points. Blanks score zero. No bonuses. Confirm plays {game === 'scrabble'
        ? <a className="underline" href="https://scrabble.merriam.com/" target="_blank" rel="noopener">in the official checker</a> : 'in your game'}. </> : 'Points use Scrabble tile values. '}
      <a href="/dictionary/" className="underline">Word list sources</a>
    </div>
    {problem && <p role="alert" className="mt-3 font-semibold">{problem}</p>}
    {results && <div className="mt-5">
      <div className="flex justify-between items-center gap-3 flex-wrap">
        <h2 ref={heading} className="tool-results-title text-xl font-bold scroll-mt-24" role="status">{results.length ? results.length.toLocaleString('en-US') + (results.length === 1 ? ' word' : ' words') : 'No matches. Try fewer filters or a different word list.'}</h2>
        {!!results.length && <button type="button" className="btn" onClick={async () => {
          try {await navigator.clipboard.writeText(results.map(r=>r.word).join('\n')); setCopy('Copied');}
          catch {setCopy('Copy unavailable');}
        }}>{copy}</button>}
      </div>
      <div className="ls-words mt-3">
        {results.slice(offset, offset + size).map(r => <div key={r.word} className="tool-result-card p-2 text-center rounded-lg border border-border bg-card">
          <strong>{r.word}</strong><small className="block text-muted-foreground">{r.score} pts</small>
        </div>)}
      </div>
      {results.length > size && <div className="flex gap-3 items-center justify-center flex-wrap mt-3">
        <button className="btn" disabled={!page} onClick={() => goToPage(page-1)}>Previous</button>
        <span>{page+1} / {Math.ceil(results.length/size)}</span>
        <button className="btn" disabled={offset + size >= results.length} onClick={() => goToPage(page+1)}>Next</button>
      </div>}
    </div>}
  </div>;
}
