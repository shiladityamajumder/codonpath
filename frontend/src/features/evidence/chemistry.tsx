import { Section } from "@/components/section";
import type { Substitution } from "@/lib/api/client";

const CHARGE = {
  positive: "Positive",
  negative: "Negative",
  neutral: "None",
  // Histidine carries a charge only some of the time.
  mostly_neutral: "Mostly none",
};

/** Kyte-Doolittle values run from -4.5 (mixes with water) to 4.5 (avoids it). */
const LIMIT = 4.5;

/** The two amino acids side by side. Chemistry alone does not show whether a change is harmful. */
export function ChemistrySection({ substitution }: { substitution: Substitution }) {
  const { before, after, chargeChanged, polarityChanged, hydropathyChange } = substitution;
  const rows = [
    ["Charge", CHARGE[before.charge], CHARGE[after.charge], chargeChanged],
    ["Polar", before.isPolar ? "Yes" : "No", after.isPolar ? "Yes" : "No", polarityChanged],
    ["Side chain", capitalise(before.sideChain), capitalise(after.sideChain), false],
    ["Mass", `${before.massDa.toFixed(1)} Da`, `${after.massDa.toFixed(1)} Da`, false],
  ] as const;

  return (
    <Section
      title="How the chemistry changes"
      intro="Amino acids differ in charge and in how they get on with water. That affects how a protein folds and what it sticks to."
    >
      <table className="w-full table-fixed text-left">
        <thead>
          <tr className="border-b border-ink align-bottom">
            <td className="w-[28%] pb-4" />
            <th scope="col" className="pr-3 pb-4 text-lg font-medium tracking-tight sm:text-2xl">
              {before.name}
            </th>
            <th scope="col" className="pb-4 text-lg font-medium tracking-tight sm:text-2xl">
              {after.name}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, old, now, isDifferent]) => (
            <tr key={name} className="border-b border-line align-top">
              <th scope="row" className="py-4 pr-3 font-normal text-ink-soft">
                {name}
              </th>
              <td className="py-4 pr-3">{old}</td>
              <td className="py-4">
                <span className={isDifferent ? "font-medium" : ""}>{now}</span>
                {isDifferent && <span className="block text-sm text-teal">Different</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-10">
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
    </Section>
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

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
