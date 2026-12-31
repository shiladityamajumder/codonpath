"use client";

import { useState, type CSSProperties } from "react";

import { Choice } from "../choice";
import { IN_RODS, ROUND, SICKLE, SPREAD } from "./cell-shapes";

const KINDS = [
  { value: "usual", name: "Usual" },
  { value: "sickle", name: "Sickle" },
] as const;
const OXYGEN = [
  { value: "high", name: "Plenty" },
  { value: "low", name: "Little" },
] as const;

type Kind = (typeof KINDS)[number]["value"];
type Oxygen = (typeof OXYGEN)[number]["value"];

const TEXT: Record<Kind, Record<Oxygen, string>> = {
  usual: {
    high: "Each hemoglobin carries oxygen and moves freely. The cell is round and soft.",
    low: "The oxygen has been given away. The hemoglobins still move freely, and the cell stays round.",
  },
  sickle: {
    high: "While they carry oxygen, sickle hemoglobins move freely too. The cell is round. Now take the oxygen away.",
    low: "Without oxygen, sickle hemoglobins stick together in long, stiff rods. The rods bend the cell into a sickle.",
  },
};

/** A red blood cell. The visitor picks the hemoglobin and the oxygen, and the cell reacts. */
export function Sickling() {
  const [kind, setKind] = useState<Kind>("sickle");
  const [oxygen, setOxygen] = useState<Oxygen>("high");
  const isSickled = kind === "sickle" && oxygen === "low";
  const shape = isSickled ? SICKLE : ROUND;

  return (
    <figure>
      <svg
        viewBox="50 20 300 260"
        className="mx-auto max-h-[26rem] w-full"
        role="img"
        aria-label={isSickled ? "A red blood cell shaped like a sickle" : "A round red blood cell"}
      >
        <path
          d={shape}
          // Browsers that can animate a shape do so. The others jump to the new one.
          style={{ d: `path("${shape}")` } as CSSProperties}
          strokeWidth="2.5"
          className="fill-surface stroke-ink transition-[d] duration-1000 ease-out"
        />
        {(isSickled ? IN_RODS : SPREAD).map(([x, y], index) => (
          <g
            key={index}
            style={{ transform: `translate(${x}px, ${y}px)` }}
            className="transition-transform duration-1000 ease-out"
          >
            <circle r="6" className="fill-ink-soft" />
            <circle
              r="2.6"
              className={`fill-teal-light transition-opacity duration-500 ${oxygen === "high" ? "" : "opacity-0"}`}
            />
            {kind === "sickle" && <circle cx="4.6" cy="-4" r="2.6" className="fill-crimson" />}
          </g>
        ))}
      </svg>

      <ul className="mt-6 flex flex-wrap gap-x-7 gap-y-2 text-sm">
        <li className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-ink-soft" /> Hemoglobin
        </li>
        <li className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-teal-light ring-3 ring-ink-soft" />
          <span className="ml-1">Oxygen</span>
        </li>
        {kind === "sickle" && (
          <li className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-crimson" /> The changed amino acid
          </li>
        )}
      </ul>

      <div className="mt-6 grid gap-5 border-t border-ink pt-6 sm:grid-cols-2 sm:gap-8">
        <Choice label="Hemoglobin" options={KINDS} value={kind} onChange={setKind} />
        <Choice label="Oxygen" options={OXYGEN} value={oxygen} onChange={setOxygen} />
      </div>
      <p aria-live="polite" className="mt-6 min-h-24 max-w-2xl lead sm:min-h-16">
        {TEXT[kind][oxygen]}
      </p>
      <figcaption className="mt-3 text-sm text-ink-soft">
        A simple drawing. A real cell holds far more hemoglobin than this.
      </figcaption>
    </figure>
  );
}
