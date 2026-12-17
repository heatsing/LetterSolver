import { useRef, useState } from 'react';
import {
  adjacentSearch, gridSamples, parseGrid, sideSearch, straightSearch,
  type GridKind, type GridMatch, type GridResult,
} from '../lib/grid-solvers';

const pageSize = 24;
const labels = {
  boggle: ['Grid letters', 'One row per line or a single string. Type Q for a Qu tile.', 'Find Boggle words'],
  search: ['Word search grid', 'One row per line, up to 40 × 40. Spaces between letters are fine.', 'Find hidden words'],
  sides: ['Letters on each side', 'Enter three letters per side, one side per line.', 'Find a chain'],
};

async function loadWords(broad: boolean, minimum: number, maximum: number, signal: AbortSignal) {
  const requests = Array.from({ length: maximum - minimum + 1 }, async (_, i) => {
    const response = await fetch('/data/words_' + (broad ? '' : 'common_') + (minimum + i) + '.json', { signal });
    if (!response.ok) throw new Error('Missing dictionary');
    const words: string[] = await response.json();
    if (!Array.isArray(words)) throw new Error('Invalid dictionary');
    return words;
  });
  return (await Promise.all(requests)).flat();
}

function PathPreview({ rows, match, kind, qu }: {
  rows: string[]; match: GridMatch; kind: GridKind; qu: boolean;
}) {
  const width = rows[0].length;
  const { path, word } = match;
  const position = (cell: number) => 'R' + (Math.floor(cell / width) + 1) + ' C' + (cell % width + 1);
  const route = kind === 'sides' ? 'Sides ' + path.map(cell => Math.floor(cell / width) + 1).join(' → ')
    : kind === 'search' ? position(path[0]) + ' → ' + position(path[path.length - 1])
    : path.map(position).join(' → ');
  return (
    <div className="gsl-preview">
      <p aria-live="polite"><strong data-selected={word}>{word.toUpperCase()}</strong> · {route}</p>
      <div className="gsl-scroll">
        <div className="gsl-grid" aria-hidden="true" style={{
          gridTemplateColumns: 'repeat(' + width + ', 1fr)',
          minWidth: width * 1.65 + 'rem', maxWidth: width * 3 + 'rem',
        }}>
          {Array.from(rows.join(''), (letter, index) => {
            const step = path.indexOf(index);
            return (
              <span key={index} className={step >= 0 ? 'gsl-hit' : ''}>
                {qu && kind === 'boggle' && letter === 'q' ? 'Qu' : letter.toUpperCase()}
                {step >= 0 && kind === 'boggle' && <sup>{step + 1}</sup>}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Matches({ result, kind, qu, sample }: {
  result: GridResult; kind: GridKind; qu: boolean; sample: boolean;
}) {
  const { rows, matches, missing, chain } = result;
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(0);
  const [selection, setSelection] = useState<GridMatch | undefined>(() => {
    const initial = sample && kind === 'boggle' ? 'cite' : chain?.[0];
    return matches.find(m => m.word === initial) ?? matches[0];
  });
  const filtered = filter ? matches.filter(m => m.word.startsWith(filter.toLowerCase())) : matches;
  const pages = Math.ceil(filtered.length / pageSize);
  const found = matches.length.toLocaleString('en-US');
  const active = selection && filtered.includes(selection) ? selection : filtered[0];
  return (
    <section className="gsl-results" data-grid-result="" aria-label="Solver results">
      <h2 role="status">{found} {matches.length === 1 ? 'word' : 'words'} found</h2>
      {missing?.length ? <p className="gsl-wrap">Missing from the grid · {missing.join(', ').toUpperCase()}</p> : null}
      {chain && (chain.length ? (
        <div className="gsl-chain">
          <p><strong>{chain.length}-word solution</strong> · All 12 letters covered</p>
          <p data-chain="">{chain.map((word, i) => (
            <span key={i}>
              {i > 0 && ' → '}
              <button type="button" onClick={() => {
                setSelection(matches.find(m => m.word === word));
                setFilter('');
                setPage(0);
              }}>{word.toUpperCase()}</button>
            </span>
          ))}</p>
        </div>
      ) : <p>No chain of six words or fewer came up. Check the sides or try the broader list.</p>)}
      {!matches.length && kind === 'boggle' && <p>Check your rows, minimum length and Qu setting, or try the broader list.</p>}
      {matches.length > 0 && (
        <div className="gsl-result-grid">
          {active && <PathPreview rows={rows} match={active} kind={kind} qu={qu} />}
          <div className="min-w-0">
            <p className="mb-2">{kind === 'sides' ? 'Select a word to see its side sequence.' : 'Select a word to highlight its path.'}</p>
            {kind !== 'search' && (
              <label className="gsl-prefix">Starts with
                <input type="text" name="match-filter" autoComplete="off" maxLength={15} value={filter}
                  placeholder="Any" onChange={e => { setFilter(e.target.value.replace(/[^a-z]/gi, '')); setPage(0); }} />
              </label>
            )}
            {!filtered.length && <p>No words start with those letters.</p>}
            <div className="gsl-choices">
              {filtered.slice(page * pageSize, (page + 1) * pageSize).map(match => (
                <button key={match.word} type="button" data-match={match.word} aria-pressed={active === match}
                  onClick={() => setSelection(match)}>{match.word}</button>
              ))}
            </div>
            {pages > 1 && (
              <div className="gsl-actions">
                <button className="btn" type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
                <span aria-live="polite">{page + 1} / {pages}</span>
                <button className="btn" type="button" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default function GridSolverTool({ kind }: { kind: GridKind }) {
  const [grid, setGrid] = useState('');
  const [targets, setTargets] = useState('');
  const [qu, setQu] = useState(true);
  const [minimum, setMinimum] = useState(3);
  const [broad, setBroad] = useState(false);
  const [answer, setAnswer] = useState<{result: GridResult; sample: boolean}>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  const [title, hint, action] = labels[kind];

  function invalidate() {
    request.current?.abort();
    setBusy(false);
    setAnswer(undefined);
    setError('');
  }

  function fill(sample: boolean) {
    invalidate();
    setGrid(sample ? gridSamples[kind] : '');
    setTargets(sample ? gridSamples.targets : '');
    setQu(true);
    setMinimum(3);
    setBroad(false);
  }

  async function run(sample = false) {
    if (sample) fill(true);
    else invalidate();
    let rows;
    try {
      rows = parseGrid(sample ? gridSamples[kind] : grid, kind);
      if (kind === 'search') {
        setAnswer({ result: straightSearch(rows, sample ? gridSamples.targets : targets), sample });
        return;
      }
    } catch (e) {
      setError((e as Error).message);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    try {
      const min = sample || kind === 'sides' ? 3 : minimum;
      const max = kind === 'sides' ? 15 : Math.min(15, rows.join('').replaceAll('q', sample || qu ? 'qu' : 'q').length);
      const words = await loadWords(!sample && broad, min, max, controller.signal);
      if (controller.signal.aborted) return;
      const result = kind === 'boggle' ? adjacentSearch(rows, words, sample || qu, min) : sideSearch(rows, words);
      setAnswer({ result, sample });
    } catch {
      if (!controller.signal.aborted) setError('Couldn’t load the word list. Please try again.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <div className="gsl" data-grid-solver={kind}>
      <form onSubmit={e => { e.preventDefault(); void run(); }} onChange={invalidate}>
        <div className="gsl-fields">
          <label>{title}
            <textarea name="grid" value={grid} onChange={e => setGrid(e.target.value)}
              maxLength={kind === 'search' ? 5000 : 160} placeholder={gridSamples[kind]} rows={kind === 'search' ? 5 : 4}
              spellCheck={false} autoCapitalize="characters" autoComplete="off" />
            <small>{hint}</small>
          </label>
          {kind === 'search' ? (
            <label>Words to find
              <textarea name="targets" value={targets} onChange={e => setTargets(e.target.value)}
                maxLength={5000} rows={5} spellCheck={false} placeholder={gridSamples.targets} />
              <small>Separate up to 100 words with spaces, commas or line breaks.</small>
            </label>
          ) : (
            <div className="gsl-options">
              <label>Word list
                <select name="list" value={broad ? 'broad' : 'common'} onChange={e => setBroad(e.target.value === 'broad')}>
                  <option value="common">Familiar English words</option>
                  <option value="broad">Broad English list</option>
                </select>
              </label>
              {kind === 'boggle' ? (
                <>
                  <label>Minimum letters
                    <select name="minimum" value={minimum} onChange={e => setMinimum(Number(e.target.value))}>
                      {[3,4,5,6,7,8].map(n => <option key={n}>{n}</option>)}
                    </select>
                  </label>
                  <label className="gsl-check"><input type="checkbox" name="qu" checked={qu} onChange={e => setQu(e.target.checked)} /> Count Q as Qu</label>
                </>
              ) : <p>Each pair of neighboring letters in a word must come from different sides. Reusing a letter later is fine.</p>}
            </div>
          )}
        </div>
        <div className="gsl-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Searching…' : action}</button>
          <button type="button" className="btn" data-example="" disabled={busy} onClick={() => void run(true)}>Try example</button>
          <button type="button" className="btn btn-ghost" onClick={() => fill(false)}>Clear</button>
        </div>
        {error && <p role="alert" className="mt-3 font-semibold">{error}</p>}
      </form>
      {answer && <Matches result={answer.result} kind={kind} qu={qu} sample={answer.sample} />}
    </div>
  );
}
