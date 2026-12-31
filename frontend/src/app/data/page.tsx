import type { Metadata } from "next";
import { connection } from "next/server";

import { ExternalLink } from "@/components/external-link";
import { Late } from "@/components/late";
import { Reveal } from "@/components/reveal";
import { Section } from "@/components/section";
import { getSources } from "@/lib/api/server";
import { formatCount, formatDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "Data and sources",
  description: "The databases behind Codonpath, their versions, and what our pages can’t tell you.",
};

const LIMITS = [
  [
    "We describe the change, not the person",
    "A page says what a change does to a protein. It can’t say what will happen to someone who has it.",
  ],
  [
    "No report doesn’t mean harmless",
    "If ClinVar has no answer, nobody has reported one there. Many variants have never been studied.",
  ],
  [
    "One reference transcript per gene",
    "Cells can read a gene in several ways. We use the main version chosen by MANE, and a second one where MANE says it matters.",
  ],
  [
    "Some effects can’t be calculated",
    "We only calculate changes inside the coding sequence. For splice signals and letters outside it, we say where the change is, not what it does.",
  ],
  [
    "Lengths are calculated from the letters",
    "When a stop signal appears early, the cell often destroys the message. Then no short protein is made at all.",
  ],
];

export default function DataPage() {
  return (
    <>
      <div className="shell section-space">
        <h1 className="max-w-4xl title-xl">Where the data comes from</h1>
        <p className="mt-6 max-w-2xl lead text-ink-soft">
          Everything here comes from public scientific databases. We check it while loading, and
          recalculate protein changes to see if they agree.
        </p>
      </div>
      <div className="bg-night text-on-night">
        <Reveal className="shell section-space">
          <h2 className="mb-10 title-lg">Our sources</h2>
          <Late fallback={<div className="h-[36rem]" role="status" aria-label="Loading" />}>
            <Sources />
          </Late>
        </Reveal>
      </div>
      <Section title="What we can’t know" first>
        <dl className="border-t border-line">
          {LIMITS.map(([title, text]) => (
            <div key={title} className="border-b border-line py-6">
              <dt className="text-xl font-medium tracking-tight">{title}</dt>
              <dd className="mt-2 max-w-2xl text-ink-soft">{text}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </>
  );
}

async function Sources() {
  await connection();
  const result = await getSources();
  if (!result.ok) return <p className="lead">{result.message}</p>;
  const { sources, liveSources, genomeBuild } = result.data;
  const row = "grid gap-x-8 gap-y-3 border-b border-night-line py-7 lg:grid-cols-[1.1fr_1.3fr_1fr]";
  return (
    <>
      <ul className="border-t border-night-line">
        {sources.map((item) => (
          <li key={item.source} className={row}>
            <h3 className="text-2xl font-medium tracking-tight">
              <ExternalLink href={item.website}>{item.name}</ExternalLink>
            </h3>
            <p>
              {item.usedFor}
              <span className="mt-1 block text-on-night-soft">{item.credit}</span>
              {item.license && <span className="block text-on-night-soft">{item.license}</span>}
            </p>
            <p className="lg:text-right">
              {item.rowCount !== null && `${formatCount(item.rowCount)} records`}
              <span className="mt-1 block text-teal-light">
                {item.version === item.releasedOn && item.releasedOn
                  ? formatDate(item.releasedOn)
                  : `Version ${item.version.replace(/^v/, "")}`}
              </span>
            </p>
          </li>
        ))}
        {liveSources.map((item) => (
          <li key={item.name} className={row}>
            <h3 className="text-2xl font-medium tracking-tight">
              <ExternalLink href={item.website}>{item.name}</ExternalLink>
            </h3>
            <p>
              {item.usedFor}
              <span className="mt-1 block text-on-night-soft">{item.credit}</span>
            </p>
            <p className="text-teal-light lg:text-right">Asked live</p>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-on-night-soft">All positions use the human genome {genomeBuild}.</p>
    </>
  );
}
