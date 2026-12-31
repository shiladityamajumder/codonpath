import type { Substitution } from "@/lib/api/client";

/** Kyte-Doolittle values run from -4.5 (mixes with water) to 4.5 (avoids it). */
const LIMIT = 4.5;

/** How well the old and the new amino acid get on with water. */
export function WaterScale({ substitution }: { substitution: Substitution }) {
  const { before, after, hydropathyChange } = substitution;
  return (
    <div>
      <p className="font-medium">
        {Math.abs(hydropathyChange) < 1
          ? "Both get on with water about equally well"
          : hydropathyChange > 0
            ? `${after.name} avoids water more`
            : `${after.name} mixes with water more easily`}
      </p>
      <div className="relative mx-3 mt-12 mb-10 h-px bg-ink">
        <Mark value={before.hydropathy} label={before.threeLetter} side="above" />
        <Mark value={after.hydropathy} label={after.threeLetter} side="below" isNew />
      </div>
      <p className="flex justify-between gap-4 text-sm text-teal">
        <span>Mixes with water (−4.5)</span>
        <span className="text-right">Avoids water (+4.5)</span>
      </p>
    </div>
  );
}

type MarkProps = { value: number; label: string; side: "above" | "below"; isNew?: boolean };

function Mark({ value, label, side, isNew = false }: MarkProps) {
  const text = `${label} ${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value)}`;
  return (
    <div
      className="absolute flex -translate-x-1/2 justify-center"
      style={{ left: `${((value + LIMIT) / (2 * LIMIT)) * 100}%` }}
    >
      <span
        className={`absolute size-3.5 -translate-y-1/2 rounded-full ring-2 ring-paper ${isNew ? "bg-crimson" : "bg-ink"}`}
      />
      <span
        className={`absolute font-medium whitespace-nowrap ${side === "above" ? "bottom-3" : "top-3"} ${isNew ? "text-crimson" : ""} ${value < -3.5 ? "left-0 -ml-2" : value > 3.5 ? "right-0 -mr-2" : ""}`}
      >
        {text}
      </span>
    </div>
  );
}
