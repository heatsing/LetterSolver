import { useEffect, useRef, useState } from "react";
import {
  loadWordleWords, solveWordleClues, wordleDictionaries,
  type ClueColor, type WordleClue, type WordleMode,
} from "@/lib/wordle-clues";

const EMPTY: WordleClue = { letters: "_____", colors: Array(5).fill("green") };
const EXAMPLE: WordleClue = { letters: "sheep", colors: ["green", "gray", "green", "gray", "yellow"] };
const PAGE_SIZE = 60;

export default function WordleSolver() {
  const [mode, setMode] = useState<WordleMode>("strict");
  const [clues, setClues] = useState([EMPTY]);
  const [include, setInclude] = useState("");
  const [exclude, setExclude] = useState("");
  const [results, setResults] = useState<string[] | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const cache = useRef<Partial<Record<WordleMode, string[]>>>({});
  const pending = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => () => pending.current?.abort(), []);

  function invalidate() {
    pending.current?.abort();
    setResults(null);
    setLoading(false);
    setError("");
    setPage(0);
    setCopyStatus("");
  }

  async function search(selected: WordleMode) {
    invalidate();
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    try {
      const words = cache.current[selected] ?? await loadWordleWords(selected, controller.signal);
      if (controller.signal.aborted) return;
      cache.current[selected] = words;
      setResults(solveWordleClues(words, clues, include, exclude));
    } catch {
      if (!controller.signal.aborted) {
        setError("Couldn’t load the selected word list. Press Find Words to try again.");
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function reset(first: WordleClue) {
    invalidate();
    setClues([first]);
    setInclude("");
    setExclude("");
  }

  function edit(row: number, clue: WordleClue) {
    invalidate();
    setClues(clues.map((old, index) => index === row ? clue : old));
  }

  function enterLetters(row: number, col: number, text: string) {
    const letters = text.toLowerCase().replace(/[^a-z_]/g, "").slice(0, 5 - col) || "_";
    const old = clues[row];
    edit(row, {
      ...old,
      letters: old.letters.slice(0, col) + letters + old.letters.slice(col + letters.length),
    });
    if (text && col + letters.length < 5) {
      document.getElementById(`clue-${row}-${col + letters.length}`)?.focus();
    }
  }

  async function copy() {
    const request = pending.current;
    try {
      await navigator.clipboard.writeText(results!.join("\n"));
      if (pending.current === request && !request?.signal.aborted) setCopyStatus("Copied");
    } catch {
      if (pending.current === request && !request?.signal.aborted) setCopyStatus("Copy unavailable");
    }
  }

  function turnPage(next: number) {
    setPage(next);
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }

  return (
    <div className="wordle-solver">
      <form autoComplete="off" spellCheck={false} onSubmit={event => { event.preventDefault(); void search(mode); }}>
        <div className="flex items-center justify-between gap-3 mb-2">
          <h2 className="text-lg font-bold">Your clues</h2>
          <button type="button" className="text-sm text-primary font-semibold underline" onClick={() => reset(EXAMPLE)}>
            Use example
          </button>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Type or paste a guess. Choose a color under each letter. Leave unknown positions empty.
        </p>

        {clues.map((clue, row) => (
          <fieldset key={row} className="mb-3 min-w-0">
            <legend className="font-semibold text-sm mb-2">
              Guess {row + 1}
              {clues.length > 1 && (
                <button type="button" className="text-xs ml-4 underline text-muted-foreground"
                  aria-label={`Remove guess ${row + 1}`}
                  onClick={() => { invalidate(); setClues(clues.filter((_, i) => i !== row)); }}>
                  Remove
                </button>
              )}
            </legend>
            <div className="clue-fields">
              {Array.from(clue.letters, (letter, col) => (
                <div key={col} className="min-w-0" data-color={letter === "_" ? "blank" : clue.colors[col]}>
                  <input id={`clue-${row}-${col}`} type="text" inputMode="text" maxLength={1}
                    className="wordle-tile" placeholder="_" value={letter === "_" ? "" : letter}
                    aria-label={row === 0 ? `Position ${col + 1}` : `Clue ${row + 1} position ${col + 1}`}
                    onFocus={event => event.currentTarget.select()}
                    onChange={event => enterLetters(row, col, event.target.value)}
                    onPaste={event => {
                      const pasted = event.clipboardData.getData("text").trim();
                      if (!/^[a-z_]{1,5}$/i.test(pasted)) return;
                      event.preventDefault();
                      enterLetters(row, col, pasted);
                    }}
                    onKeyDown={event => {
                      if (event.key === "Backspace" && letter === "_" && col) {
                        event.preventDefault();
                        document.getElementById(`clue-${row}-${col - 1}`)?.focus();
                      }
                    }}
                  />
                  <select aria-label={`Clue ${row + 1} color at position ${col + 1}`}
                    value={clue.colors[col]}
                    onChange={event => {
                      const colors = [...clue.colors];
                      colors[col] = event.target.value as ClueColor;
                      edit(row, { ...clue, colors });
                    }}>
                    <option value="green">Green</option>
                    <option value="yellow">Yellow</option>
                    <option value="gray">Gray</option>
                  </select>
                </div>
              ))}
            </div>
          </fieldset>
        ))}

        {clues.length < 6 && (
          <button type="button" className="text-sm text-primary font-semibold py-2"
            onClick={() => { invalidate(); setClues([...clues, EMPTY]); }}>
            + Add another guess
          </button>
        )}
        <div className="grid gap-3 sm:grid-cols-2 mt-3">
          <label className="min-w-0">
            <span className="block text-sm font-semibold mb-1">Include letters</span>
            <input id="include-letters" className="input uppercase" value={include} maxLength={5}
              onChange={event => { invalidate(); setInclude(event.target.value.replace(/[^a-z]/gi, "").toLowerCase()); }}
            />
            <span className="tool-helper-text">EE requires at least two Es in total.</span>
          </label>
          <label className="min-w-0">
            <span className="block text-sm font-semibold mb-1">Exclude letters</span>
            <input id="exclude-letters" className="input uppercase" value={exclude} maxLength={26}
              onChange={event => { invalidate(); setExclude(event.target.value.replace(/[^a-z]/gi, "").toLowerCase()); }}
            />
            <span className="tool-helper-text">Only letters absent from the entire word.</span>
          </label>
        </div>
        <div className="my-4">
          <label htmlFor="wordle-dict-mode" className="block text-sm font-semibold mb-1">Word list</label>
          <select id="wordle-dict-mode" className="input" value={mode}
            onChange={event => {
              const selected = event.target.value as WordleMode;
              setMode(selected);
              if (results || loading) void search(selected);
              else invalidate();
            }}>
            <option value="strict">{wordleDictionaries.strict.name}</option>
            <option value="wide">{wordleDictionaries.wide.name}</option>
          </select>
          <p className="tool-helper-text mt-1">
            Independent English lists ranked by frequency. <a className="underline" href="/dictionary/">Sources and limits</a>
          </p>
        </div>
        <div className="flex gap-3">
          <button type="submit" className="btn btn-primary flex-1" disabled={loading}>
            {loading ? "Searching…" : "Find Words"}
          </button>
          <button type="button" className="btn" onClick={() => reset(EMPTY)}>Reset</button>
        </div>
      </form>
      {error && <p role="alert" className="tool-empty-state mt-4">{error}</p>}
      {results && (
        <section className="mt-6" aria-label="Matching words">
          <div className="tool-results-head flex flex-wrap gap-2 items-center justify-between mb-4">
            <h2 className="tool-results-title font-bold scroll-mt-20" tabIndex={-1} ref={heading} aria-live="polite">
              {results.length.toLocaleString("en-US")} {results.length === 1 ? "match" : "matches"}
            </h2>
            {!!results.length && <button type="button" className="btn" onClick={copy}>{copyStatus || "Copy all"}</button>}
          </div>
          {results.length === 0 ? (
            <p className="tool-empty-state">
              Check each color and make sure you haven’t excluded a required letter.
              {mode === "strict" && " You can also switch to the broader list."}
            </p>
          ) : (
            <ul className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2">
              {results.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(word => (
                <li key={word} className="tool-result-card rounded-lg border bg-card text-center py-2 font-bold uppercase tracking-wide">
                  {word}
                </li>
              ))}
            </ul>
          )}
          {results.length > PAGE_SIZE && (
            <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
              <button type="button" className="btn" disabled={!page} onClick={() => turnPage(page - 1)}>Previous</button>
              <span role="status" className="text-sm">Page {page + 1} of {Math.ceil(results.length / PAGE_SIZE)}</span>
              <button type="button" className="btn" disabled={(page + 1) * PAGE_SIZE >= results.length}
                onClick={() => turnPage(page + 1)}>Next</button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
