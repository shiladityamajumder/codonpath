"use client";

import { useState } from "react";

import { Choice } from "../choice";

const AGES = [
  { value: "baby", name: "Baby" },
  { value: "adult", name: "Adult" },
] as const;
const COPIES = [
  { value: 0, name: "None" },
  { value: 1, name: "One" },
  { value: 2, name: "Two" },
];
type Age = (typeof AGES)[number]["value"];

const SUGARS = 12;
/** Most people still have a little lactase as adults. */
const CUT_WITH_LITTLE = 3;

export function Milk() {
  const [age, setAge] = useState<Age>("adult");
  const [copies, setCopies] = useState(0);
  const isOn = age === "baby" || copies > 0;

  return (
    <figure>
      <div
        role="img"
        aria-label={`Milk sugar in the gut. ${isOn ? "All of it is" : "Only some of it is"} cut into two parts.`}
        className="grid grid-cols-3 gap-x-4 gap-y-6 rounded-lg border border-line bg-surface px-4 py-8 sm:grid-cols-6 sm:py-10"
      >
        {Array.from({ length: SUGARS }, (_, index) => (
          <Sugar key={index} isCut={isOn || index % (SUGARS / CUT_WITH_LITTLE) === 1} />
        ))}
      </div>
      <p className="mt-5 flex items-center gap-3">
        <span
          className={`flex h-6 w-11 rounded-full p-1 transition-colors duration-500 ${isOn ? "bg-ink" : "bg-[#8b8b87]"}`}
          aria-hidden
        >
          <span
            className={`size-4 rounded-full bg-white transition-transform duration-500 ${isOn ? "translate-x-5" : ""}`}
          />
        </span>
        The lactase gene is {isOn ? "on" : "turned down"}
      </p>
      <div className="mt-6 grid gap-5 border-t border-ink pt-6 sm:grid-cols-2 sm:gap-8">
        <Choice label="Age" options={AGES} value={age} onChange={setAge} />
        <Choice
          label="Copies with the letter T"
          options={COPIES}
          value={copies}
          onChange={setCopies}
        />
      </div>
      <p aria-live="polite" className="mt-6 min-h-24 max-w-2xl lead">
        {age === "baby"
          ? "Nearly all babies make lactase, whichever letter they have. It cuts milk sugar into two parts that the gut can take up."
          : copies === 0
            ? "After early childhood, the gene is slowly turned down. Much of the milk sugar stays whole, and that can cause pain and gas."
            : `The gene stays on. ${copies === 1 ? "One copy with T is enough" : "With two copies, the result is the same as with one"}, and milk sugar is cut as it was in childhood.`}
      </p>
      <figcaption className="mt-3 text-sm text-ink-soft">
        A simple drawing. The number of cut sugars is only an example.
      </figcaption>
    </figure>
  );
}

/** Lactose is two smaller sugars in one. Lactase cuts the link between them. */
function Sugar({ isCut }: { isCut: boolean }) {
  const move = "transition-transform duration-700 ease-out";
  return (
    <svg viewBox="0 0 80 40" className="mx-auto w-full max-w-18" aria-hidden>
      <path
        d="M30 20H50"
        strokeWidth="4"
        className={`stroke-ink transition-opacity duration-300 ${isCut ? "opacity-0" : ""}`}
      />
      <path
        d="M22 8l10.4 6v12L22 32l-10.4-6V14z"
        className={`fill-ink-soft ${move}`}
        style={{ transform: `translate(${isCut ? 1 : 3}px, ${isCut ? -3 : 0}px)` }}
      />
      <path
        d="M58 8l10.4 6v12L58 32l-10.4-6V14z"
        className={`fill-teal ${move}`}
        style={{ transform: `translate(${isCut ? -1 : -3}px, ${isCut ? 3 : 0}px)` }}
      />
    </svg>
  );
}
