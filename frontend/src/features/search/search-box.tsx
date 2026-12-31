"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { ArrowRight, SearchIcon } from "@/components/icons";
import { ApiError, searchFor, type SearchResult, type Suggestion } from "@/lib/api/client";
import { KIND_LABELS, onlyAnswer, pageFor } from "./links";

type State =
  | { step: "idle" }
  | { step: "searching" }
  // While typing we only suggest. Messages such as "nothing found" wait until Search is pressed.
  | { step: "suggest"; suggestions: Suggestion[] }
  | { step: "choose"; result: SearchResult }
  | { step: "problem"; message: string };

type Props = {
  examples?: string[];
  autoFocus?: boolean;
  /** For use on the crimson band. */
  onCrimson?: boolean;
  /** Called when the visitor leaves for a result. */
  onLeave?: () => void;
};

const TYPING_PAUSE_MS = 180;

export function SearchBox({ examples = [], autoFocus, onCrimson = false, onLeave }: Props) {
  const router = useRouter();
  const inputId = useId();
  const root = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController>(null);
  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ step: "idle" });

  useEffect(() => () => request.current?.abort(), []);

  /** Only the newest request may change what is on screen. */
  function startRequest(): AbortSignal {
    request.current?.abort();
    request.current = new AbortController();
    return request.current.signal;
  }

  async function suggest(query: string) {
    const signal = startRequest();
    if (query.trim().length < 2) return setState({ step: "idle" });
    await new Promise((resolve) => setTimeout(resolve, TYPING_PAUSE_MS));
    if (signal.aborted) return;
    try {
      const { suggestions } = await searchFor(query, signal);
      if (!signal.aborted) setState({ step: "suggest", suggestions });
    } catch {
      // Suggestions are an extra. Pressing Search still explains what went wrong.
      if (!signal.aborted) setState({ step: "idle" });
    }
  }

  async function search(query: string) {
    if (!query.trim()) return;
    const signal = startRequest();
    setState({ step: "searching" });
    try {
      const result = await searchFor(query, signal);
      if (signal.aborted) return;
      const page = onlyAnswer(result);
      if (page) {
        router.push(page);
        leave();
      } else {
        setState({ step: "choose", result });
      }
    } catch (error) {
      if (signal.aborted) return;
      const message = error instanceof ApiError ? error.message : "Something went wrong.";
      setState({ step: "problem", message });
    }
  }

  function leave() {
    setState({ step: "idle" });
    onLeave?.();
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void search(text);
  }

  /** Arrow keys move between the text field and the results. Escape closes the results. */
  function handleKeys(event: KeyboardEvent) {
    if (event.key === "Escape" && state.step !== "idle") {
      event.preventDefault();
      event.stopPropagation();
      startRequest();
      setState({ step: "idle" });
      root.current?.querySelector("input")?.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const stops = [...(root.current?.querySelectorAll<HTMLElement>("input, [data-result]") ?? [])];
    const next = stops.indexOf(event.target as HTMLElement) + (event.key === "ArrowDown" ? 1 : -1);
    if (stops[next]) {
      event.preventDefault();
      stops[next].focus();
    }
  }

  return (
    <div ref={root} onKeyDown={handleKeys}>
      <form onSubmit={handleSubmit} role={onCrimson ? undefined : "search"}>
        <label htmlFor={inputId} className="font-medium">
          Search a gene, variant, protein or disease
        </label>
        <div className="mt-3 flex rounded-lg border border-ink bg-surface text-ink shadow-[0_1px_0_#0a0a0a] focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-current">
          <SearchIcon className="ml-4 size-5 shrink-0 self-center text-ink-soft max-sm:hidden" />
          <input
            id={inputId}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              void suggest(event.target.value);
            }}
            maxLength={120}
            autoComplete="off"
            autoCapitalize="none"
            autoFocus={autoFocus}
            spellCheck={false}
            className="h-14 min-w-0 flex-1 bg-transparent px-4 text-lg outline-none sm:px-3"
          />
          <button
            type="submit"
            disabled={state.step === "searching"}
            className={`m-1.5 button-main rounded-md disabled:opacity-60 ${onCrimson ? "bg-ink hover:bg-night-raised" : ""}`}
          >
            {state.step === "searching" ? "Searching…" : "Search"}
          </button>
        </div>
      </form>

      {/* The results float, so the page doesn't jump while someone types. */}
      <div className="relative z-20">
        <div aria-live="polite" className="absolute inset-x-0 top-2">
          {state.step === "problem" && <Panel message={state.message} />}
          {state.step === "suggest" && <Panel suggestions={state.suggestions} onOpen={leave} />}
          {state.step === "choose" && (
            <Panel
              message={state.result.message}
              suggestions={state.result.suggestions}
              onOpen={leave}
            />
          )}
        </div>
      </div>

      {examples.length > 0 && (
        <p
          className={`mt-3 flex flex-wrap items-center gap-x-4 ${onCrimson ? "text-white" : "text-ink-soft"}`}
        >
          Try
          {examples.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => {
                setText(example);
                void search(example);
              }}
              className={`min-h-11 text-link ${onCrimson ? "text-white" : "text-ink"}`}
            >
              {example}
            </button>
          ))}
        </p>
      )}
    </div>
  );
}

type PanelProps = { message?: string | null; suggestions?: Suggestion[]; onOpen?: () => void };

function Panel({ message, suggestions = [], onOpen }: PanelProps) {
  if (!message && suggestions.length === 0) return null;
  return (
    <div className="animate-appear overflow-hidden rounded-lg border border-ink bg-surface text-ink shadow-xl">
      {message && <p className="px-4 py-3">{message}</p>}
      {suggestions.length > 0 && (
        <ul className="max-h-96 divide-y divide-line overflow-y-auto border-line not-first:border-t">
          {suggestions.map((item) => (
            <li key={`${item.kind}-${item.identifier}`}>
              <Link
                href={pageFor(item)}
                onClick={onOpen}
                data-result
                className="group grid grid-cols-[5.5rem_1fr_auto] items-center gap-x-2 px-4 py-3 -outline-offset-2 hover:bg-paper focus:bg-paper"
              >
                <span className="self-start text-ink-soft">{KIND_LABELS[item.kind]}</span>{" "}
                <span className="min-w-0">
                  <span className="block font-medium wrap-anywhere">{item.title}</span>
                  {item.context && <span className="block text-ink-soft">{item.context}</span>}
                  {item.note && <span className="block text-ink-soft">{item.note}</span>}
                </span>
                <ArrowRight className="size-4 text-crimson opacity-0 transition-opacity group-hover:opacity-100 group-focus:opacity-100" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
