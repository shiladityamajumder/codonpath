import { ExternalLink } from "@/components/external-link";
import { Late } from "@/components/late";
import { Section } from "@/components/section";
import { WaterScale } from "@/features/evidence/water-scale";
import { getEffect, PlaceBand, StoryBand } from "@/features/guides/bands";
import { Guide, guideMetadata, Text } from "@/features/guides/guide";
import { Inheritance } from "@/features/guides/inheritance";
import { QUESTIONS, SOURCES } from "@/features/guides/sickle-cell/content";
import { GeneLetters } from "@/features/guides/sickle-cell/gene-letters";
import { HemoglobinDrawing } from "@/features/guides/sickle-cell/hemoglobin-drawing";
import { Sickling } from "@/features/guides/sickle-cell/sickling";

const VARIANT = "11-5227002-T-A";

export const metadata = guideMetadata("/learn/sickle-cell");

export default function SickleCellGuide() {
  return (
    <Guide
      href="/learn/sickle-cell"
      lead="It starts with a single letter of DNA. Follow that letter from the gene to the blood, and try each step yourself."
      opening={<GeneLetters />}
      questions={QUESTIONS}
      links={[
        { href: `/variant/${VARIANT}`, name: "This variant, with its reports in ClinVar" },
        { href: "/gene/HBB", name: "Other variants in HBB" },
        { href: "/condition/C0002895", name: "Sickle cell disease and its genes" },
      ]}
      sources={SOURCES}
      checkedOn="2026-12-31"
    >
      <Section title="Hemoglobin carries your oxygen">
        <Text className="mb-12">
          <p>
            Red blood cells contain a protein called hemoglobin. It picks up oxygen in the lungs and
            brings it to the rest of the body. Each hemoglobin is made of four chains, and HBB is
            the recipe for two of them.
          </p>
        </Text>
        <HemoglobinDrawing />
      </Section>

      <StoryBand
        variantId={VARIANT}
        title="One letter becomes one amino acid"
        words="Cells read DNA in groups of three letters. Here GAG becomes GTG. GAG stands for glutamate, and GTG stands for valine, so one amino acid in the chain is replaced."
        note="Your textbook may call this change Glu6Val or E6V, while we say number 7. Both mean the same place. Cells cut off the first amino acid of this chain, and older books start counting after it."
      />

      <Section title="The new amino acid avoids water" first>
        <Text className="mb-12">
          <p>
            Glutamate has an electric charge and mixes well with water. Valine has no charge and
            avoids water. Hemoglobin is surrounded by water, so the valine tends to stick to
            anything nearby that avoids water too.
          </p>
        </Text>
        <Late fallback={<div className="h-40" />}>
          <Water />
        </Late>
      </Section>

      <PlaceBand
        variantId={VARIANT}
        title="It sits on the outside"
        label="3D drawing of one hemoglobin beta chain. Amino acid 7 is marked, on the outside."
      >
        <p>
          Number 7 is on the surface of the chain, where it can reach other hemoglobins. The valine
          fits into a small pocket on the next one, like a snap fastener. Scientists measured this
          contact in{" "}
          <ExternalLink href="https://www.rcsb.org/structure/2HBS">
            crystals of sickle hemoglobin
          </ExternalLink>
          .
        </p>
      </PlaceBand>

      <Section
        title="Without oxygen, they stick together"
        intro="This is one red blood cell. Change the hemoglobin and the oxygen, and see what happens."
        first
      >
        <Sickling />
        <Text className="mt-10">
          <p>
            Sickle-shaped cells are stiff. They can block small blood vessels, which causes strong
            pain and can damage organs. They also break early. A sickle cell lasts 10 to 20 days,
            instead of the usual 90 to 120, so the body runs short of red blood cells.
          </p>
        </Text>
      </Section>

      <Section
        title="One copy or two"
        intro="Everyone has two copies of HBB, one from each parent. Pick what the parents have."
      >
        <Inheritance
          gene="HBB"
          copyName="sickle"
          meanings={{
            two: "Sickle cell disease",
            one: "Sickle cell trait, usually without symptoms",
            none: "Neither the disease nor the trait",
          }}
        />
        <p className="mt-6 max-w-2xl text-ink-soft">
          There are other forms of sickle cell disease. In those, one copy has the sickle letter and
          the other copy has a different change in HBB.
        </p>
      </Section>

      <Section title="Why so many people have this letter">
        <Text>
          <p>
            One sickle copy gives some protection against malaria. Where malaria was common, that
            was an advantage, so the letter was passed on more often. A study of the whole world
            found this pattern most clearly in Africa.
          </p>
          <p>
            The disease is most common in people with African, Mediterranean, Middle Eastern or
            Indian ancestors. About 7.7 million people lived with it in 2021.
          </p>
        </Text>
      </Section>

      <Section title="What can be done">
        <Text>
          <p>
            A blood test finds the disease, even in newborn babies. Medicine can make sickling
            rarer, and a bone marrow transplant can cure some people. In December 2023, the United
            States approved two gene therapies. One adds a changed gene, the other edits a gene that
            the patient already has.
          </p>
        </Text>
      </Section>
    </Guide>
  );
}

async function Water() {
  const effect = await getEffect(VARIANT);
  return effect?.substitution ? <WaterScale substitution={effect.substitution} /> : null;
}
