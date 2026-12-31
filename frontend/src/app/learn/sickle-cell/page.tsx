import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { ArrowRight } from "@/components/icons";
import { ExternalLink } from "@/components/external-link";
import { Section } from "@/components/section";
import { WaterScale } from "@/features/evidence/water-scale";
import { GuideSources } from "@/features/guides/guide-sources";
import { Quiz } from "@/features/guides/quiz";
import { QUESTIONS, SOURCES } from "@/features/guides/sickle-cell/content";
import { GeneLetters } from "@/features/guides/sickle-cell/gene-letters";
import { HemoglobinDrawing } from "@/features/guides/sickle-cell/hemoglobin-drawing";
import { Inheritance } from "@/features/guides/sickle-cell/inheritance";
import { Sickling } from "@/features/guides/sickle-cell/sickling";
import { StructureViewer } from "@/features/structure-viewer/structure-viewer";
import { describeMark } from "@/features/structure-viewer/variant-mark";
import { VariantStory } from "@/features/variant-story/variant-story";
import { getVariant } from "@/lib/api/server";

const VARIANT = "11-5227002-T-A";

export const metadata: Metadata = {
  title: "How one letter causes sickle cell disease",
  description:
    "Follow one changed letter in the HBB gene to the shape of a blood cell. A short guide for students and teachers.",
};

const NEXT = [
  { href: `/variant/${VARIANT}`, name: "This variant, with its reports in ClinVar" },
  { href: "/gene/HBB", name: "Other variants in HBB" },
  { href: "/condition/C0002895", name: "Sickle cell disease and its genes" },
];

export default function SickleCellGuide() {
  return (
    <article>
      <div className="shell pt-12 pb-20 lg:pt-20 lg:pb-28">
        <h1 className="max-w-5xl animate-rise title-xl">
          How one letter causes sickle cell disease
        </h1>
        <p className="mt-6 mb-14 max-w-2xl animate-rise lead text-ink-soft [animation-delay:0.08s]">
          It starts with a single letter of DNA. Follow that letter from the gene to the blood, and
          try each step yourself.
        </p>
        <GeneLetters />
      </div>

      <Section title="Hemoglobin carries your oxygen">
        <p className="mb-12 max-w-2xl lead">
          Red blood cells contain a protein called hemoglobin. It picks up oxygen in the lungs and
          brings it to the rest of the body. Each hemoglobin is made of four chains, and HBB is the
          recipe for two of them.
        </p>
        <HemoglobinDrawing />
      </Section>

      <Suspense fallback={<div className="h-[52rem] bg-night" />}>
        <LetterChapter />
      </Suspense>

      <Section title="The new amino acid avoids water" first>
        <p className="mb-12 max-w-2xl lead">
          Glutamate has an electric charge and mixes well with water. Valine has no charge and
          avoids water. Hemoglobin is surrounded by water, so the valine tends to stick to anything
          nearby that avoids water too.
        </p>
        <Suspense fallback={<div className="h-40" />}>
          <WaterChapter />
        </Suspense>
      </Section>

      <Suspense fallback={<div className="h-[52rem] bg-night" />}>
        <PlaceChapter />
      </Suspense>

      <Section
        title="Without oxygen, they stick together"
        intro="This is one red blood cell. Change the hemoglobin and the oxygen, and see what happens."
        first
      >
        <Sickling />
        <p className="mt-10 max-w-2xl lead">
          Sickle-shaped cells are stiff. They can block small blood vessels, which causes strong
          pain and can damage organs. They also break early. A sickle cell lasts 10 to 20 days,
          instead of the usual 90 to 120, so the body runs short of red blood cells.
        </p>
      </Section>

      <Section
        title="One copy or two"
        intro="Everyone has two copies of HBB, one from each parent. Pick what the parents have."
      >
        <Inheritance />
        <p className="mt-6 max-w-2xl text-ink-soft">
          There are other forms of sickle cell disease. In those, one copy has the sickle letter and
          the other copy has a different change in HBB.
        </p>
      </Section>

      <Section title="Why so many people have this letter">
        <div className="grid max-w-2xl gap-5 lead">
          <p>
            One sickle copy gives some protection against malaria. Where malaria was common, that
            was an advantage, so the letter was passed on more often. A study of the whole world
            found this pattern most clearly in Africa.
          </p>
          <p>
            The disease is most common in people with African, Mediterranean, Middle Eastern or
            Indian ancestors. About 7.7 million people lived with it in 2021.
          </p>
        </div>
      </Section>

      <Section title="What can be done">
        <p className="max-w-2xl lead">
          A blood test finds the disease, even in newborn babies. Medicine can make sickling rarer,
          and a bone marrow transplant can cure some people. In December 2023, the United States
          approved two gene therapies. One adds a changed gene, the other edits a gene that the
          patient already has.
        </p>
      </Section>

      <Section title="Check what you remember">
        <Quiz questions={QUESTIONS} />
      </Section>

      <Section title="Look further">
        <ul className="border-t border-line">
          {NEXT.map(({ href, name }) => (
            <li key={href} className="border-b border-line">
              <Link
                href={href}
                className="group flex items-center justify-between gap-6 py-5 text-xl font-medium tracking-tight transition-colors hover:text-crimson"
              >
                {name}
                <ArrowRight className="size-5 shrink-0 text-crimson transition-transform group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <GuideSources sources={SOURCES} checkedOn="2026-12-31" />
    </article>
  );
}

/** The data for the drawings. Without it, the guide still explains each step in words. */
async function getEffect() {
  await connection();
  const variant = await getVariant(VARIANT);
  return variant.ok ? (variant.data.effects[0] ?? null) : null;
}

async function LetterChapter() {
  const effect = await getEffect();
  const title = "One letter becomes one amino acid";
  return (
    <div className="bg-night text-on-night">
      <div className="shell section-space">
        {effect ? (
          <VariantStory effect={effect} title={title} />
        ) : (
          <>
            <h2 className="max-w-3xl title-lg">{title}</h2>
            <p className="mt-6 max-w-2xl lead">
              Cells read DNA in groups of three letters. Here GAG becomes GTG. GAG stands for
              glutamate, and GTG stands for valine, so one amino acid in the chain is replaced.
            </p>
            <p className="mt-4 text-on-night-soft">The drawing isn’t available right now.</p>
          </>
        )}
        <p className="mt-10 max-w-2xl text-on-night-soft">
          Your textbook may call this change Glu6Val or E6V, while we say number 7. Both mean the
          same place. Cells cut off the first amino acid of this chain, and older books start
          counting after it.
        </p>
      </div>
    </div>
  );
}

async function WaterChapter() {
  const effect = await getEffect();
  return effect?.substitution ? <WaterScale substitution={effect.substitution} /> : null;
}

async function PlaceChapter() {
  const effect = await getEffect();
  const structure = effect?.protein?.structure;
  return (
    <div className="bg-night text-on-night">
      <div className="shell grid gap-x-10 gap-y-10 section-space lg:grid-cols-12">
        <div className="min-w-0 lg:order-2 lg:col-span-4">
          <h2 className="title-lg">It sits on the outside</h2>
          <p className="mt-6 lead">
            Number 7 is on the surface of the chain, where it can reach other hemoglobins. The
            valine fits into a small pocket on the next one, like a snap fastener.
          </p>
          <p className="mt-6 text-on-night-soft">
            Scientists measured this contact in{" "}
            <ExternalLink href="https://www.rcsb.org/structure/2HBS">
              crystals of sickle hemoglobin
            </ExternalLink>
            .
            {structure &&
              " The drawing shows one usual chain, as predicted by AlphaFold, with the place marked."}
          </p>
        </div>
        {effect && structure && (
          <div className="min-w-0 lg:col-span-8">
            <StructureViewer
              modelUrl={structure.modelUrl}
              label="3D drawing of one hemoglobin beta chain. Amino acid 7 is marked, on the outside."
              mark={describeMark(effect).mark}
            />
          </div>
        )}
      </div>
    </div>
  );
}
