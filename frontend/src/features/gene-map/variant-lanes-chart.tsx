"use client";

import { useState, type PointerEvent } from "react";

import { CLASSIFICATIONS } from "@/features/variant-story/wording";
import type { ClassificationGroup } from "@/lib/api/client";
import { formatCount, plural } from "@/lib/format";
import type { VariantLanes } from "./lanes";

export type Range = { from: number; to: number };

type Props = {
  lanes: VariantLanes;
  range: Range | null;
  chosen: ClassificationGroup | null;
  onRange: (range: Range | null) => void;
  onLane: (group: ClassificationGroup) => void;
};

/**
 * One row of bars per ClinVar answer, all along the same protein. Each row has its own scale,
 * so that small groups stay visible. Click or drag to choose a stretch of the protein.
 */
export function VariantLanesChart({ lanes: data, range, chosen, onRange, onLane }: Props) {
  const { lanes, stretches, proteinLength } = data;
  const [hovered, setHovered] = useState<number | null>(null);
  const [dragStart, setDragStart] = useState<number | null>(null);

  function stretchAt(event: PointerEvent<HTMLElement>): number {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - left) / width) * stretches.length);
    return Math.min(Math.max(index, 0), stretches.length - 1);
  }

  function finish(event: PointerEvent<HTMLElement>) {
    if (dragStart === null) return;
    const [first, last] = [dragStart, stretchAt(event)].sort((a, b) => a - b);
    setDragStart(null);
    onRange({ from: stretches[first].from, to: stretches[last].to });
  }

  const isInside = (index: number) => {
    if (dragStart !== null && hovered !== null) {
      return index >= Math.min(dragStart, hovered) && index <= Math.max(dragStart, hovered);
    }
    return !range || (stretches[index].to >= range.from && stretches[index].from <= range.to);
  };
  const shown = hovered === null ? null : stretches[hovered];

  return (
    <div className="mt-10">
      <p
        className="mb-6 flex min-h-12 max-w-2xl items-end text-on-night-soft"
        aria-hidden={!!shown}
      >
        {shown ? (
          <span className="text-teal-light">
            {shown.from === shown.to
              ? `Amino acid ${formatCount(shown.from)}`
              : `Amino acids ${formatCount(shown.from)} to ${formatCount(shown.to)}`}
            {": "}
            {lanes.map(({ group, counts }) => `${counts[hovered!]} ${SHORT[group]}`).join(", ")}
          </span>
        ) : (
          "Each bar counts the variants in one stretch of the protein. Choose a stretch, or a row, to see its variants below."
        )}
      </p>

      <div className="grid gap-x-8 sm:grid-cols-[13rem_1fr]">
        {lanes.map(({ group, total, counts, highest }) => (
          <div key={group} className="contents">
            <button
              type="button"
              aria-pressed={chosen === group}
              onClick={() => onLane(group)}
              className="flex min-h-11 items-baseline justify-between gap-3 self-end border-b border-night-line pb-2 text-left transition-colors hover:text-white aria-pressed:border-crimson sm:h-24 sm:flex-col sm:justify-end sm:gap-0"
            >
              <span className={chosen && chosen !== group ? "text-on-night-soft" : ""}>
                {CLASSIFICATIONS[group]}
              </span>
              <span className="text-xl font-medium tracking-tight sm:text-2xl">
                {formatCount(total)}
              </span>
            </button>
            <div
              role="img"
              aria-label={`${CLASSIFICATIONS[group]}: ${plural(total, "variant")}, at most ${highest} in one stretch`}
              onPointerDown={(event) => setDragStart(stretchAt(event))}
              onPointerMove={(event) => setHovered(stretchAt(event))}
              onPointerUp={finish}
              onPointerLeave={() => {
                setHovered(null);
                setDragStart(null);
              }}
              className="flex h-20 cursor-crosshair touch-pan-y items-end border-b border-night-line max-sm:mb-5 sm:h-24"
            >
              {counts.map((count, index) => (
                <span
                  key={index}
                  className={`flex h-full flex-1 items-end px-[0.5px] ${hovered === index ? "bg-night-line" : ""}`}
                >
                  <span
                    className={`w-full transition-colors ${isInside(index) && (!chosen || chosen === group) ? "bg-on-night" : "bg-[#5c5c59]"}`}
                    style={{ height: count ? `max(2px, ${(count / highest) * 88}%)` : 0 }}
                  />
                </span>
              ))}
            </div>
          </div>
        ))}
        <p className="mt-3 flex justify-between text-sm text-teal-light sm:col-start-2">
          <span>1</span>
          <span>Amino acid {formatCount(proteinLength ?? 0)}</span>
        </p>
      </div>
      <p className="mt-6 text-sm text-on-night-soft">
        Each row has its own scale. Compare the shapes, not the heights, between rows. Variants
        outside the protein are counted but not drawn.
      </p>

      <RangeForm range={range} length={proteinLength ?? 1} onRange={onRange} />
    </div>
  );
}

const SHORT: Record<ClassificationGroup, string> = {
  pathogenic: "pathogenic",
  uncertain: "uncertain",
  conflicting: "conflicting",
  benign: "benign",
  other: "other",
};

/** Does the same as dragging, for keyboards and screen readers. */
function RangeForm({
  range,
  length,
  onRange,
}: {
  range: Range | null;
  length: number;
  onRange: Props["onRange"];
}) {
  const field =
    "h-11 w-24 rounded-lg border border-[#73736f] bg-night-raised px-3 text-on-night tabular-nums";
  return (
    <form
      key={`${range?.from}-${range?.to}`}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const [from, to] = [Number(data.get("from")), Number(data.get("to"))].sort((a, b) => a - b);
        onRange({ from, to });
      }}
      className="mt-6 flex flex-wrap items-center gap-3"
    >
      <label className="flex items-center gap-3">
        Amino acids
        <input
          name="from"
          type="number"
          required
          min={1}
          max={length}
          defaultValue={range?.from}
          className={field}
        />
      </label>
      <label className="flex items-center gap-3">
        to
        <input
          name="to"
          type="number"
          required
          min={1}
          max={length}
          defaultValue={range?.to}
          className={field}
        />
      </label>
      <button
        type="submit"
        className="min-h-11 rounded-lg border border-[#73736f] px-5 transition-colors hover:border-on-night"
      >
        Show
      </button>
    </form>
  );
}
