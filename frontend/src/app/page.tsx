import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { ArrowRight } from "@/components/icons";
import { Section } from "@/components/section";
import { GenePlayground } from "@/features/gene-playground/gene-playground";
import { SearchBox } from "@/features/search/search-box";
import { VariantStory } from "@/features/variant-story/variant-story";
import { getSources, getVariant } from "@/lib/api/server";
import { formatCount } from "@/lib/format";
import { SITE_TAGLINE } from "@/lib/site";

const SICKLE_CELL = "11-5227002-T-A";

/** One well-known example for each way in which a change can act. */
const EXAMPLES = [
  { id: SICKLE_CELL, name: "Sickle cell disease", what: "One amino acid is replaced in HBB" },
  {
    id: "7-117559590-ATCT-A",
    name: "Cystic fibrosis, F508del",
    what: "One amino acid goes missing in CFTR",
  },
  {
    id: "17-43124027-ACT-A",
    name: "Inherited breast cancer risk",
    what: "The reading frame shifts in BRCA1",
  },
  { id: "1-169549811-C-T", name: "Factor V Leiden", what: "One amino acid is replaced in F5" },
  {
    id: "2-135851076-G-A",
    name: "Drinking milk as an adult",
    what: "The change is outside the lactase gene",
  },
];

export default function HomePage() {
  return (
    <>
      <div className="shell grid grid-cols-1 gap-x-16 gap-y-14 pt-12 pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:pt-20 lg:pb-28">
        <div>
          <h1 className="animate-rise title-xl">{SITE_TAGLINE}</h1>
          <p className="mt-6 mb-10 max-w-md animate-rise lead text-ink-soft [animation-delay:0.08s]">
            This is a real gene. Pick any three letters, change one, and watch what happens to the
            protein.
          </p>
          <div className="relative z-10 animate-rise [animation-delay:0.16s]">
            <SearchBox examples={["HBB", "rs334", "CFTR G542X", "sickle cell"]} />
          </div>
        </div>
        <GenePlayground />
      </div>

      <Suspense fallback={<div className="h-[44rem] bg-night" />}>
        <SickleCellStory />
      </Suspense>

      <Section
        title="Start with an example"
        intro="A change in DNA can act in several ways. Each of these shows a different one."
        first
      >
        <ul className="border-t border-ink">
          {EXAMPLES.map(({ id, name, what }) => (
            <li key={id} className="border-b border-line">
              <Link
                href={`/variant/${id}`}
                className="group grid items-baseline gap-x-6 py-5 sm:grid-cols-[1fr_1fr_auto]"
              >
                <span className="text-xl font-medium tracking-tight transition-colors group-hover:text-crimson sm:text-2xl">
                  {name}
                </span>
                <span className="text-ink-soft">{what}</span>
                <ArrowRight className="size-5 self-center text-crimson transition-transform group-hover:translate-x-1 max-sm:hidden" />
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Suspense>
        <DataSection />
      </Suspense>

      <div className="bg-crimson text-white">
        <div className="shell grid grid-cols-1 items-end gap-x-16 gap-y-8 py-16 lg:grid-cols-2 lg:py-20">
          <h2 className="title-lg">Know a gene or a variant? Look it up.</h2>
          <SearchBox onCrimson />
        </div>
      </div>
    </>
  );
}

async function SickleCellStory() {
  await connection();
  const variant = await getVariant(SICKLE_CELL);
  if (!variant.ok || variant.data.effects.length === 0) return null;
  return (
    <div className="bg-night text-on-night">
      <div className="shell section-space">
        <VariantStory
          effect={variant.data.effects[0]}
          title="Follow the sickle cell change, step by step"
        />
        <p className="mt-10">
          <Link href="/learn/sickle-cell" className="text-link">
            Read how this letter causes the disease
          </Link>
        </p>
      </div>
    </div>
  );
}

async function DataSection() {
  await connection();
  const result = await getSources();
  if (!result.ok) return null;
  const rows = (source: string) =>
    formatCount(result.data.sources.find((item) => item.source === source)?.rowCount ?? 0);
  const numbers = [
    [rows("clinvar"), "variants with a report in ClinVar"],
    [rows("mane"), "reference transcripts from MANE"],
    [rows("uniprot"), "human proteins from UniProt"],
  ];
  return (
    <Section
      title="Real data, with its source"
      intro={
        <>
          Every page names the databases behind it and their versions.{" "}
          <Link href="/data" className="text-ink text-link">
            See all sources
          </Link>
        </>
      }
    >
      <dl className="grid gap-x-8 gap-y-10 sm:grid-cols-3">
        {numbers.map(([number, label]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="mt-3 text-ink-soft">{label}</dt>
            <dd className="text-4xl font-medium tracking-tighter">{number}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
