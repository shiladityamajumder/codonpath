import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { LoadFailed } from "@/components/page-message";
import { PageLoading } from "@/components/page-loading";
import { Section } from "@/components/section";
import { SourceSection } from "@/components/source-list";
import { ChromosomeMap } from "@/features/explore/chromosome-map";
import { PartLinks } from "@/features/explore/list-links";
import { LETTERS, letterHref } from "@/features/explore/lists";
import { Topics } from "@/features/explore/topics";
import { getExploreOverview } from "@/lib/api/server";
import { formatCount } from "@/lib/format";

export const metadata: Metadata = {
  title: "Explore",
  description: "Browse human diseases, traits and genes: by topic, from A to Z, or by chromosome.",
};

export default function ExplorePage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Explore />
    </Suspense>
  );
}

async function Explore() {
  await connection();
  const result = await getExploreOverview();
  if (!result.ok) return <LoadFailed {...result} />;
  const { topics, conditionCount, chromosomes, sources } = result.data;

  return (
    <>
      <div className="shell section-space">
        <h1 className="max-w-4xl animate-rise title-xl">Find a place to start</h1>
        <p className="mt-6 mb-14 max-w-2xl animate-rise lead text-ink-soft [animation-delay:0.08s] sm:mb-20">
          Pick a disease or a trait that you know. Beside each one is its main gene in ClinVar’s
          reports.
        </p>
        <Topics topics={topics} />
      </div>

      <div className="bg-night text-on-night">
        <div className="shell section-space">
          <h2 className="title-lg">Or start from a chromosome</h2>
          <p className="mt-4 mb-12 max-w-2xl text-on-night-soft">
            Our DNA is packed into 22 pairs of chromosomes, plus X and Y. They are drawn to scale.
            Light parts hold many genes, dark parts only a few.
          </p>
          <ChromosomeMap chromosomes={chromosomes} first="11" />
        </div>
      </div>

      <Section
        title="All diseases and traits"
        intro={`ClinVar names ${formatCount(conditionCount)}. Choose a first letter.`}
        first
      >
        <PartLinks
          label="Conditions by first letter"
          links={LETTERS.map((letter) => ({
            name: letter === "other" ? "0–9" : letter,
            href: letterHref(letter),
          }))}
        />
      </Section>
      <SourceSection sources={sources} />
    </>
  );
}
