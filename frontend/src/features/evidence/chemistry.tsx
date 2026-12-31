import { Section } from "@/components/section";
import type { Substitution } from "@/lib/api/client";
import { WaterScale } from "./water-scale";

const CHARGE = {
  positive: "Positive",
  negative: "Negative",
  neutral: "None",
  // Histidine carries a charge only some of the time.
  mostly_neutral: "Mostly none",
};

/** The two amino acids side by side. Chemistry alone does not show whether a change is harmful. */
export function ChemistrySection({ substitution }: { substitution: Substitution }) {
  const { before, after, chargeChanged, polarityChanged } = substitution;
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
        <WaterScale substitution={substitution} />
      </div>
    </Section>
  );
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
