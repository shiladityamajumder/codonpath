"use client";

import { useState } from "react";

import { describeEdit, type Edit } from "@/features/gene-playground/effect";
import { formatCount, plural } from "@/lib/format";
import { BarList } from "../bar-list";
import { ALL_EDITS, CODONS, count, EFFECTS, randomEdits, type Effect } from "./random-changes";

const NOTHING = count([]);
const ALL = count(ALL_EDITS);

/** Changes random letters of HBB and keeps count of what happens. */
export function LetterLottery() {
  const [counts, setCounts] = useState(NOTHING);
  const [last, setLast] = useState<Edit | null>(null);
  const total = counts.same + counts.replaced + counts.signal;

  function change(amount: number) {
    const edits = randomEdits(amount);
    setCounts(count(edits, counts));
    setLast(edits[edits.length - 1]);
  }

  return (
    <figure>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => change(1)} className="button-main">
          Change one letter
        </button>
        <button
          type="button"
          onClick={() => change(100)}
          className="min-h-12 rounded-lg border border-ink px-5 font-medium transition-colors hover:bg-line"
        >
          Change 100 letters
        </button>
        {total > 0 && (
          <button
            type="button"
            onClick={() => {
              setCounts(NOTHING);
              setLast(null);
            }}
            className="min-h-12 px-3 text-link"
          >
            Start again
          </button>
        )}
      </div>

      <div aria-live="polite" className="mt-6 min-h-24">
        {last ? <LastChange edit={last} /> : <p className="lead">Nothing has changed yet.</p>}
      </div>

      <div className="mt-6 border-t border-ink pt-6">
        <p className="mb-6 text-ink-soft">
          {total === 0 ? "No changes so far" : `${plural(total, "random change")} so far`}
        </p>
        <BarList
          rows={(Object.keys(EFFECTS) as Effect[]).map((effect) => ({
            name: EFFECTS[effect],
            value: counts[effect],
          }))}
        />
      </div>
      <figcaption className="mt-8 max-w-2xl text-ink-soft">
        The coding letters of HBB can change in {formatCount(ALL_EDITS.length)} ways, one letter at
        a time. {formatCount(ALL.same)} of them keep the protein the same.
      </figcaption>
    </figure>
  );
}

function LastChange({ edit }: { edit: Edit }) {
  const { before, after, names, sentence } = describeEdit(CODONS, edit);
  return (
    <>
      <p className="font-mono text-2xl">
        <Codon letters={before} />
        <span className="mx-3 text-ink-soft">→</span>
        <Codon letters={after} changed={edit.place} />
      </p>
      <p className="mt-2 max-w-2xl">
        {names.from !== names.to && `${names.from} becomes ${names.to.toLowerCase()}. `}
        <span className="text-ink-soft">{sentence}</span>
      </p>
    </>
  );
}

function Codon({ letters, changed }: { letters: string; changed?: number }) {
  return (
    <span>
      {[...letters].map((letter, place) => (
        <span key={place} className={place === changed ? "font-semibold text-crimson" : ""}>
          {letter}
        </span>
      ))}
    </span>
  );
}
