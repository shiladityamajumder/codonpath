"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";

import { ApiError, searchFor, type SearchResult, type Suggestion } from "@/lib/api/client";
import { KIND_LABELS, onlyAnswer, pageFor } from "./links";

type State =
  | { step: "idle" }
  | { step: "searching" }
  | { step: "choose"; result: SearchResult }
  | { step: "problem"; message: string };

const EXAMPLES = ["HBB", "rs334", "HBB E6V", "sickle cell"];

export function SearchBox() {
  const router = useRouter();
  const inputId = useId();
  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ step: "idle" });

  async function search(query: string) {
    if (!query.trim()) return;
    setState({ step: "searching" });
    try {
      const result = await searchFor(query);
      const page = onlyAnswer(result);
      if (page) {
        router.push(page);
        setState({ step: "idle" });
      } else {
        setState({ step: "choose", result });
      }
    } catch (error) {
      const message = error instanceof ApiError ? error.message : "Something went wrong.";
      setState({ step: "problem", message });
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void search(text);
  }

  return (
    <div>
      <form onSubmit={handleSubmit} role="search">
        <label htmlFor={inputId} className="font-medium">
          Search a gene, variant, protein or disease
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id={inputId}
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={64}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-4 py-3 font-mono"
          />
          <button
            type="submit"
            disabled={state.step === "searching"}
            className="rounded-lg bg-brand px-6 py-3 font-medium text-on-brand disabled:opacity-60"
          >
            {state.step === "searching" ? "Searching…" : "Search"}
          </button>
        </div>
      </form>

      <p className="mt-3 flex flex-wrap items-center gap-x-3 text-ink-soft">
        Try
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => {
              setText(example);
              void search(example);
            }}
            className="py-1 font-mono text-brand underline underline-offset-4"
          >
            {example}
          </button>
        ))}
      </p>

      <div aria-live="polite" className="mt-4">
        {state.step === "problem" && <p className="text-problem">{state.message}</p>}
        {state.step === "choose" && <Choices result={state.result} />}
      </div>
    </div>
  );
}

function Choices({ result }: { result: SearchResult }) {
  return (
    <>
      {result.message && <p className="mb-3">{result.message}</p>}
      {result.suggestions.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {result.suggestions.map((item) => (
            <li key={`${item.kind}-${item.identifier}`} className="px-4 py-3">
              <Choice item={item} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Choice({ item }: { item: Suggestion }) {
  const page = pageFor(item);
  const title = (
    <>
      <span className="text-ink-soft">{KIND_LABELS[item.kind]}</span>{" "}
      <span className="font-medium">{item.title}</span>
    </>
  );
  return (
    <>
      {page ? (
        <Link href={page} className="underline-offset-4 hover:underline">
          {title}
        </Link>
      ) : (
        <p>{title}</p>
      )}
      {item.context && <p className="text-ink-soft">{item.context}</p>}
      {item.note && <p className="text-ink-soft">{item.note}</p>}
    </>
  );
}
