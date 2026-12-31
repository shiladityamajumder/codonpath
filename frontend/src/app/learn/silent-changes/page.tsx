import Link from "next/link";

import { Section } from "@/components/section";
import { StoryBand } from "@/features/guides/bands";
import { Guide, guideMetadata, Text } from "@/features/guides/guide";
import { CodonTable } from "@/features/guides/silent-changes/codon-table";
import { QUESTIONS, SOURCES } from "@/features/guides/silent-changes/content";
import { LetterLottery } from "@/features/guides/silent-changes/letter-lottery";
import { ShorterProtein } from "@/features/guides/silent-changes/shorter-protein";

const VARIANT = "11-5227001-C-T";
const PROGERIA = "1-156138613-C-T";

export const metadata = guideMetadata("/learn/silent-changes");

export default function SilentChangesGuide() {
  return (
    <Guide
      href="/learn/silent-changes"
      lead="We hear about the changes that cause disease. Most changes don’t. One reason is built into the genetic code itself."
      opening={<CodonTable />}
      questions={QUESTIONS}
      links={[
        { href: `/variant/${VARIANT}`, name: "The silent change next to the sickle cell letter" },
        { href: `/variant/${PROGERIA}`, name: "The silent change that causes progeria" },
      ]}
      sources={SOURCES}
      checkedOn="2026-12-31"
    >
      <Section
        title="Change letters at random"
        intro="This uses the real recipe of HBB, a gene for hemoglobin. Keep going and watch the bars settle."
      >
        <LetterLottery />
      </Section>

      <StoryBand
        variantId={VARIANT}
        title="Right next to a famous letter"
        words="Letter 20 of HBB causes sickle cell disease when it changes. Letter 21 is right next to it. Here GAG becomes GAA. Both stand for glutamate, so the protein stays the same."
        note="Letter 20 of HBB causes sickle cell disease when it becomes T. This change is in letter 21, the very next one."
      />

      <Section title="When silent isn’t silent" first>
        <Text className="mb-12">
          <p>
            Before a cell builds a protein, it cuts pieces out of the gene’s message and joins the
            rest. The letters also tell it where to cut. So a change can keep the code the same and
            still move a cut.
          </p>
          <p>
            That happens in the gene LMNA. GGC becomes GGT, and both stand for glycine. But the cell
            now cuts in the wrong place, and the protein loses a piece.
          </p>
        </Text>
        <ShorterProtein />
        <Text className="mt-12">
          <p>
            The result is progeria, a disease that makes children seem to age very fast. It is very
            rare, about 1 in 4 million newborns.{" "}
            <Link href={`/variant/${PROGERIA}`} className="text-link">
              ClinVar lists this silent change as pathogenic
            </Link>
            .
          </p>
        </Text>
      </Section>

      <Section title="What to remember">
        <Text>
          <p>
            “Silent” only tells you about the code. Most silent changes do nothing, and so do many
            others. To know whether a change matters, someone has to study it.
          </p>
        </Text>
      </Section>
    </Guide>
  );
}
