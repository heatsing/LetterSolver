"use client";

import { useMemo, useRef, useState } from "react";
import { getRackScore, getScrabbleScore } from "@/lib/unscramble";

const PAGE_SIZE = 60;
const lists = {
  common: "Common English",
  board: "Board words (ENABLE1)",
  all: "Extended English",
  wordle: "Wordle suggestions (5)",
};
type Dictionary = keyof typeof lists;
type SortMode = "score" | "length" | "alphabetical";
type Props = { variant?: "default" | "finder-card" | "crossplay" | "scramble" };
type Result = { word: string; score: number };
const empty = { letters: "", starts: "", ends: "", contains: "", length: "", include: "", exclude: "", pattern: "" };
const filterFields = [
  ["starts", "Starts", "Required first letters"],
  ["ends", "Ends", "Required last letters"],
  ["contains", "Contains", "Keep these letters together, in this order"],
  ["length", "Length", "Exact word length, from 2 to 15"],
  ["exclude", "Exclude", "Remove words with any of these letters"],
  ["include", "Include", "Require these letters in any order. Enter EE for two Es."],
] as const;

// Cache by source as well as length. Failed requests must remain retryable.
const cache = new Map<string, Promise<string[]>>();
function loadWords(len: number, dictionary: Dictionary): Promise<string[]> {
  const file = dictionary === "wordle" ? "words_wordle_answers_5"
    : dictionary === "all" ? "words_" + len : "words_" + dictionary + "_" + len;
  const known = cache.get(file);
  if (known) return known;
  const request = fetch("/data/" + file + ".json").then(async response => {
    if (!response.ok) throw new Error("Word list unavailable");
    const words = await response.json();
    if (!Array.isArray(words)) throw new Error("Invalid word list");
    return words as string[];
  }).catch(error => { cache.delete(file); throw error; });
  cache.set(file, request);
  return request;
}

function matchWords(words: string[][], query: typeof empty): Result[] {
  const { letters, starts, ends, contains, include, exclude, pattern } = query;
  const forbidden = Array.from(new Set(exclude));
  const required = Array.from(new Set(include), letter => ({ letter, count: include.split(letter).length - 1 }));
  const boardScore = getScrabbleScore(pattern.replaceAll(".", ""));
  const matches: Result[] = [];
  for (const list of words) {
    for (const word of list) {
      if (!word.startsWith(starts) || !word.endsWith(ends) || !word.includes(contains)) continue;
      if (forbidden.some(c => word.includes(c))) continue;
      if (required.some(({ letter, count }) => word.split(letter).length - 1 < count)) continue;
      let needed = word;
      if (pattern) {
        needed = "";
        for (let i = 0; i < pattern.length; i++) {
          if (pattern[i] === ".") needed += word[i];
          else if (pattern[i] !== word[i]) { needed = ""; break; }
        }
        if (!needed) continue;
      }
      const score = letters ? getRackScore(needed, letters) : getScrabbleScore(word);
      if (score >= 0) matches.push({ word, score: score + boardScore });
    }
  }
  return matches;
}

export default function WordsStartWithTool({ variant = "default" }: Props) {
  const card = variant === "finder-card";
  const crossplay = variant === "crossplay";
  const scramble = variant === "scramble";
  const [query, setQuery] = useState(empty);
  const [dictionary, setDictionary] = useState<Dictionary>(crossplay ? "board" : "common");
  const [exact, setExact] = useState(scramble);
  const [sort, setSort] = useState<SortMode>(crossplay ? "score" : "length");
  const [results, setResults] = useState<Result[] | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(0);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const wildCount = query.letters.split("?").length - 1;
  const activeLength = (mode: Dictionary) => mode === "wordle" ? 5
    : query.pattern.length || (exact && query.letters.length) || Number(query.length);

  function clearResults() {
    ++request.current;
    setError("");
    setResults(null);
    setPage(0);
    setLoading(false);
  }

  function update(field: keyof typeof empty, input: string) {
    clearResults();
    const value = field === "letters" ? input.replace(/\s/g, "?").replace(/[^a-z?]/gi, "")
      : field === "pattern" ? input.replace(/[_?]/g, ".").replace(/[^a-z.]/gi, "")
      : field === "length" ? input.replace(/[^0-9]/g, "") : input.replace(/[^a-z]/gi, "");
    setQuery({ ...query, [field]: value.toLowerCase() });
  }

  async function search(mode: Dictionary) {
    clearResults();
    const id = request.current;
    const { letters, starts, ends, contains, include, exclude, pattern } = query;
    if (wildCount > 3) return setError("Use up to three blanks.");
    if (!letters && (crossplay || scramble)) return setError("Enter your letters first.");
    if (!letters && !query.length && !starts && !ends && !contains && !include && !exclude) {
      return setError("Enter some letters or set a filter.");
    }
    const size = activeLength(mode);
    if ((size || query.length !== "") && (size < 2 || size > 15)) return setError("Choose a length from 2 to 15.");
    if (pattern && !pattern.includes(".")) return setError("Use a dot for each space you want to fill.");
    const spaces = pattern ? pattern.split(".").length - 1 : size || 2;
    if (letters && spaces > letters.length) return setError("Add more letters or choose a shorter word.");
    if (exact && mode === "wordle" && letters.length !== 5) return setError("Use five letters or turn off “Use every letter”.");
    if (Array.from(include + starts + ends + contains + pattern).some(letter => exclude.includes(letter))) {
      return setError("A required letter also appears in Exclude.");
    }
    const min = Math.max(2, starts.length, ends.length, contains.length, include.length);
    const max = size || letters.length || 15;
    if (min > max) return setError("Your filters require more letters than the available space.");
    const lengths = size ? [size] : Array.from({ length: max - min + 1 }, (_, i) => max - i);
    setLoading(true);
    try {
      const loaded = await Promise.all(lengths.map(len => loadWords(len, mode)));
      if (id === request.current) setResults(matchWords(loaded, query));
    } catch {
      if (id === request.current) setError("Couldn’t load the selected word list. Please search again.");
    } finally {
      if (id === request.current) setLoading(false);
    }
  }

  function switchList(mode: Dictionary) {
    if (mode === dictionary) return;
    setDictionary(mode);
    if (mode === "wordle" && sort === "score") setSort("length");
    if (loading || results || error) void search(mode);
  }

  function goTo(next: number) {
    setPage(next);
    resultHeading.current?.scrollIntoView({ block: "start" });
  }

  const locked = dictionary === "wordle" || !!query.pattern || (exact && !!query.letters);
  const available = (Object.keys(lists) as Dictionary[]).filter(key => !crossplay || key !== "wordle");
  const ordered = useMemo(() => results && results.slice().sort((a, b) =>
    sort === "length" ? b.word.length - a.word.length
      : sort === "score" ? b.score - a.score : a.word.localeCompare(b.word)), [results, sort]);
  const totalPages = Math.ceil((ordered?.length || 0) / PAGE_SIZE);

  return (
    <div className={"wst-tool" + (card ? " wst-tool-finder-card" : "") + (crossplay ? " crossplay-tool" : "")}>
      {!crossplay && (
        <div className={card ? "wst-dict-pill" : "wst-dict-tabs"} role="group" aria-label="Dictionary">
          {available.map(mode => (
            <button key={mode} type="button" aria-pressed={dictionary === mode}
              className={(card ? "wst-dict-pill-btn" : "wst-dict-tab") + (dictionary === mode ? " is-active" : "")}
              onClick={() => switchList(mode)}>
              {lists[mode]}
            </button>
          ))}
        </div>
      )}
      <form className="wst-form-shell" onSubmit={e => { e.preventDefault(); void search(dictionary); }}>
        <div className="wst-main-search">
          <svg className="wst-search-icon" width="22" height="22" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          <input type="text" className="wst-main-input" maxLength={15}
            placeholder={crossplay ? "Rack letters" : "Your letters"}
            value={query.letters.toUpperCase()} onChange={e => update("letters", e.target.value)}
            autoComplete="off" spellCheck={false} aria-label="Your letters, use ? or space for up to three wildcards" />
        </div>
        <div className="wst-advanced">
          {crossplay && (
            <label className="wst-field wst-pattern">
              <span className="wst-field-label">Board pattern (optional)</span>
              <input className="wst-field-input" type="text" aria-label="Board pattern" maxLength={15} value={query.pattern.toUpperCase()}
                onChange={e => update("pattern", e.target.value)} autoComplete="off" spellCheck={false}
                placeholder="..A.."/>
              <span>Type the letters already on the board. Use a dot for each open square.</span>
            </label>
          )}
          <div className="wst-grid">
            {filterFields.map(([key, label, hint]) => (
              <label className="wst-field" key={key}>
                <span className="wst-field-label">
                  {label}
                  <span title={hint} aria-hidden="true" className="wst-field-hint">?</span>
                </span>
                <input type="text" inputMode={key === "length" ? "numeric" : "text"}
                  className="wst-field-input" aria-label={label} maxLength={key === "length" ? 2 : key === "exclude" ? 26 : 15}
                  disabled={key === "length" && locked} placeholder={key === "length" ? "Any" : ""}
                  value={key === "length" && locked ? activeLength(dictionary) : query[key]}
                  onChange={e => update(key, e.target.value)} autoComplete="off" spellCheck={false} />
              </label>
            ))}
          </div>
          {crossplay && (
            <label className="wst-select-wrap">
              <span className="wst-field-label">Word list</span>
              <select className="wst-select" aria-label="Word list" value={dictionary} onChange={e => switchList(e.target.value as Dictionary)}>
                {available.map(mode => <option key={mode} value={mode}>{lists[mode]}</option>)}
              </select>
            </label>
          )}
          {scramble && (
            <label className="wst-exact">
              <input type="checkbox" checked={exact} onChange={e => { clearResults(); setExact(e.target.checked); }} />
              Use every letter
            </label>
          )}
          <button className="wst-search-btn" type="submit" disabled={loading || wildCount > 3}>
            {loading ? "Searching…" : scramble ? "Unscramble" : "Search"}
          </button>
          <div className="wst-note">
            <span aria-live="polite">{wildCount > 3 ? "Use up to three blanks." : "Use ? or space for a blank."} <a href="/dictionary/">Word lists</a></span>
            <button type="button" onClick={() => { clearResults(); setQuery(empty); setExact(scramble); }}>Clear</button>
          </div>
          {error && <p className="wst-error" role="alert">{error}</p>}
        </div>
      </form>

      {ordered && (
        <div className="wst-results">
          <h2 className="wst-results-title" role="status" ref={resultHeading}>
            {ordered.length.toLocaleString("en-US")} {ordered.length === 1 ? "word" : "words"} in {lists[dictionary]}
          </h2>
          {ordered.length === 0 ? (
            <p className="wst-results-empty">Try fewer filters or choose a different word list.</p>
          ) : (
            <>
              <div className="wst-result-options">
                <span>{dictionary === "wordle" ? "Unofficial five-letter suggestions." : "Scrabble tile values. Blanks score zero. No bonuses."}</span>
                <select aria-label="Sort results" value={sort} onChange={e => { setPage(0); setSort(e.target.value as SortMode); }}>
                  <option value="length">{dictionary === "wordle" ? "Most familiar" : "Longest first"}</option>
                  {dictionary !== "wordle" && <option value="score">Highest points</option>}
                  <option value="alphabetical">A–Z</option>
                </select>
              </div>
              <ul className="wst-results-list">
                {ordered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(({ word, score }) => (
                  <li key={word} className="wst-results-item">
                    <span className="wst-results-word">{word.toUpperCase()}</span>
                    {dictionary !== "wordle" && <span className="wst-results-pts">{score} pts</span>}
                  </li>
                ))}
              </ul>
              {totalPages > 1 && (
                <nav className="wst-page-controls" aria-label="Result pages">
                  <button type="button" disabled={!page} onClick={() => goTo(page - 1)}>Previous</button>
                  <span>Page {page + 1} of {totalPages}</span>
                  <button type="button" disabled={page + 1 === totalPages} onClick={() => goTo(page + 1)}>Next</button>
                </nav>
              )}
            </>
          )}
        </div>
      )}

      <style>{`
        .wst-tool { max-width: 36rem; margin: 0 auto; text-align: left; }
        .wst-main-search:focus-within { outline: 3px solid #1f442b; outline-offset: 2px; }
        .wst-pattern { margin-bottom: .9rem; color: #475569; font-size: .8rem; }
        .wst-field-input:disabled { background: #f1f5f9; }
        .wst-exact { display: flex; gap: .5rem; color: #0f172a; margin-bottom: 1rem; align-items: center; }
        .wst-note { display: flex; align-items: center; justify-content: space-between; gap: .5rem; color: #475569; margin-top: .8rem; font-size: .8rem; }
        .wst-note button, .wst-note a { font-weight: 600; color: #245632; text-decoration: underline; cursor: pointer; }
        .wst-result-options, .wst-page-controls {
          display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap;
          font-size: .85rem; gap: .5rem; color: white; margin-block: .8rem;
        }
        .wst-result-options select, .wst-page-controls button { padding: .4rem .65rem; background: white; color: #0f172a; border-radius: .5rem; cursor: pointer; }
        .wst-page-controls button:disabled { opacity: .6; cursor: default; }
        .wst-tool-finder-card {
          max-width: 46rem;
        }
        .wst-dict-pill {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
          margin: 0 auto 2rem;
        }
        .wst-dict-pill-btn {
          border: 1px solid rgb(255 255 255 / 0.7);
          border-radius: 999px;
          background: rgb(255 255 255 / 0.08);
          color: #fff;
          font-size: 0.9rem;
          font-weight: 800;
          line-height: 1;
          padding: 0.72rem 0.95rem;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
        }
        .wst-dict-pill-btn:hover {
          background: rgb(255 255 255 / 0.18);
        }
        .wst-dict-pill-btn.is-active {
          background: #fff;
          border-color: #fff;
          color: #0f172a;
        }
        .wst-tool-finder-card .wst-form-shell {
          background: #fff;
          border-radius: 1rem;
          padding: 1.5rem;
          box-shadow: 0 16px 40px rgb(15 23 42 / 0.16);
        }
        .wst-tool-finder-card .wst-main-search {
          border: 2px solid #111827;
          border-radius: 1rem;
          box-shadow: none;
          margin-bottom: 0.65rem;
          padding: 0.85rem 1.1rem;
        }
        .wst-tool-finder-card .wst-main-input {
          text-align: left;
          text-transform: none;
          letter-spacing: 0;
          font-weight: 500;
          font-size: 1.05rem;
        }
        .wst-tool-finder-card .wst-advanced {
          box-shadow: none;
          padding: 0;
          border-radius: 0;
        }
        .wst-tool-finder-card .wst-grid {
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 0.5rem;
        }
        .wst-tool-finder-card .wst-field {
          gap: 0.3rem;
        }
        .wst-tool-finder-card .wst-field-label {
          color: #334155;
          font-size: 0.8rem;
          font-weight: 800;
          padding: 0 0.15rem;
        }
        .wst-tool-finder-card .wst-field-input {
          min-height: 3.45rem;
          border: 1px solid #d7dde4;
          border-radius: 0.75rem;
          padding: 0 0.85rem;
          color: #0f172a;
          font-size: 1rem;
          font-weight: 600;
          background: #fff;
        }
        .wst-tool-finder-card .wst-search-btn {
          display: block;
          width: min(12rem, 100%);
          margin: 1.5rem auto 0;
          text-transform: none;
          letter-spacing: 0;
          font-size: 1.05rem;
          color: #111827;
          background: #f2c244;
          box-shadow: none;
        }
        @media (max-width: 680px) {
          .wst-tool-finder-card .wst-form-shell {
            padding: 1rem;
          }
          .wst-tool-finder-card .wst-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .wst-dict-pill { gap: 0.4rem; }
          .wst-dict-pill-btn {
            font-size: 0.82rem;
            padding: 0.62rem 0.75rem;
          }
        }
        .wst-dict-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 0.4rem;
          justify-content: center;
          margin: 0 0 0.85rem;
        }
        .wst-dict-tab {
          border: 1px solid rgb(255 255 255 / 0.55);
          background: rgb(255 255 255 / 0.15);
          color: #fff;
          font-size: 0.72rem;
          font-weight: 700;
          border-radius: 999px;
          padding: 0.32rem 0.6rem;
          cursor: pointer;
          white-space: nowrap;
        }
        .wst-dict-tab:hover {
          background: rgb(255 255 255 / 0.25);
        }
        .wst-dict-tab.is-active {
          background: #fff;
          border-color: #fff;
          color: #0f172a;
        }
        .wst-main-search {
          position: relative;
          display: flex;
          align-items: center;
          background: #fff;
          border-radius: 9999px;
          padding: 0.65rem 1.25rem 0.65rem 1rem;
          box-shadow: 0 4px 24px rgb(0 0 0 / 0.12);
          margin-bottom: 1.25rem;
        }
        .wst-search-icon {
          flex-shrink: 0;
          color: #0f172a;
          margin-right: 0.65rem;
          opacity: 0.75;
        }
        .wst-main-input {
          flex: 1;
          min-width: 0;
          border: none;
          background: transparent;
          font-size: 1rem;
          font-weight: 600;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #0f172a;
          outline: none;
          text-align: center;
        }
        .wst-main-input::placeholder { color: #94a3b8; font-weight: 600; }

        .wst-advanced {
          background: #fff;
          border-radius: 1rem;
          padding: 1.25rem;
          box-shadow: 0 8px 32px rgb(0 0 0 / 0.12);
        }
        .wst-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.75rem 1rem;
          margin-bottom: 1rem;
        }

        .wst-field { display: flex; flex-direction: column; gap: 0.35rem; }
        .wst-field-label {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 0.8rem;
          font-weight: 700;
          color: #0f172a;
        }
        .wst-field-hint {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 1.125rem;
          height: 1.125rem;
          border-radius: 999px;
          border: 1px solid #cbd5e1;
          font-size: 0.65rem;
          font-weight: 800;
          color: #64748b;
          cursor: help;
        }
        .wst-field-input {
          width: 100%;
          border: 1px solid #cbd5e1;
          border-radius: 9999px;
          padding: 0.5rem 0.85rem;
          font-size: 0.9rem;
          color: #0f172a;
          background: #fff;
        }
        .wst-select-wrap { display: block; margin-bottom: 1rem; }
        .wst-select {
          width: 100%;
          border: 1px solid #cbd5e1;
          border-radius: 0.5rem;
          padding: 0.6rem 0.75rem;
          font-size: 0.9rem;
          font-weight: 600;
          color: #0f172a;
          background: #fff;
          cursor: pointer;
        }
        .wst-search-btn {
          width: 100%;
          border: none;
          border-radius: 9999px;
          padding: 0.85rem 1rem;
          font-size: 1rem;
          font-weight: 800;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #3f3f46;
          background: var(--wst-search-btn-bg, #f5c14e);
          box-shadow: 0 2px 0 var(--wst-search-btn-shadow, #d4a017);
          cursor: pointer;
        }
        .wst-search-btn:hover:not(:disabled) { filter: brightness(1.03); }
        .wst-search-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        .wst-error {
          margin-top: 1rem;
          text-align: center;
          color: #9f1239;
          font-weight: 600;
        }
        .wst-results { margin-top: 2rem; padding: 0 0.25rem 2rem; }
        .wst-results-title {
          color: #fff;
          scroll-margin-top: 5rem;
          font-size: 1.125rem;
          font-weight: 700;
          margin-bottom: 1rem;
          text-align: center;
        }
        .wst-results-empty { color: rgb(255 255 255 / 0.9); text-align: center; }
        .wst-results-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(7rem, 1fr));
          gap: 0.5rem;
        }
        .wst-results-item {
          background: rgb(255 255 255 / 0.15);
          border: 1px solid rgb(255 255 255 / 0.25);
          border-radius: 0.5rem;
          padding: 0.5rem 0.35rem;
          text-align: center;
        }
        .wst-results-word {
          display: block;
          overflow-wrap: anywhere;
          font-weight: 800;
          letter-spacing: 0.06em;
          color: #fff;
          font-size: 0.9rem;
        }
        .wst-results-pts { font-size: 0.7rem; color: rgb(255 255 255 / 0.75); }
      `}</style>
    </div>
  );
}
