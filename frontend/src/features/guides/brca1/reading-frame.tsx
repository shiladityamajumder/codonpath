"use client";

import { useState } from "react";

import { AMINO_ACIDS } from "@/lib/science/genetic-code";
import { Choice } from "../choice";
import { BRCA1_START, FIRST_REMOVED, FIRST_SHOWN, readWithout } from "./reading";

const OPTIONS = [
  { value: 0, name: "None" },
  { value: 1, name: "One" },
  { value: 2, name: "Two" },
  { value: 3, name: "Three" },
];
const PROTEIN_LENGTH = 1863;

/** The visitor takes letters out of BRCA1 and sees how the cell reads the rest. */
export function ReadingFrame() {
  const [count, setCount] = useState(2);
  const { codons, stopsAt } = readWithout(count);
  const removed = BRCA1_START.slice(FIRST_REMOVED - 1, FIRST_REMOVED - 1 + count);

  return (
    <figure>
      <Choice label="Letters to take out" options={OPTIONS} value={count} onChange={setCount} />
      <ol
        aria-label="The groups of three letters, with their amino acids"
        className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(3.4rem,1fr))] gap-x-1 gap-y-4"
      >
        {codons.map(({ letters, aminoAcid, isNew }, index) => {
          const isStop = aminoAcid === "*";
          return (
            <li key={`${count}-${index}`} className="animate-appear text-center">
              <span className="block text-xs text-teal">{FIRST_SHOWN + index}</span>
              <span
                className={`mt-0.5 block rounded-[3px] font-mono text-lg ${isStop ? "bg-ink text-white" : isNew ? "font-medium text-crimson" : ""}`}
              >
                {letters}
              </span>
              <span className={`block text-sm ${isStop ? "font-medium" : "text-ink-soft"}`}>
                {AMINO_ACIDS[aminoAcid].short}
              </span>
            </li>
          );
        })}
        {stopsAt === null && <li className="self-center text-center text-ink-soft">and on</li>}
      </ol>
      <p aria-live="polite" className="mt-8 min-h-24 max-w-2xl border-t border-ink pt-5 lead">
        {count === 0
          ? "This is the usual reading. It goes on for all 1,863 amino acids."
          : stopsAt === null
            ? `Without ${removed}, one group changes and another is lost. After that, the reading is the same as before.`
            : `Without ${removed}, every group after the gap is different. At number ${stopsAt}, a stop signal appears by chance. Only ${stopsAt - 1} of ${PROTEIN_LENGTH.toLocaleString("en-US")} amino acids would be made.`}
      </p>
      <figcaption className="mt-4 text-sm text-ink-soft">
        Real letters of BRCA1, from amino acid {FIRST_SHOWN} on. Source: MANE 1.5, NM_007294.4.
      </figcaption>
    </figure>
  );
}
