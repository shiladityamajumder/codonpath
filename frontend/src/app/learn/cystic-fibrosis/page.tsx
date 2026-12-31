import { Section } from "@/components/section";
import { PlaceBand, StoryBand } from "@/features/guides/bands";
import { Channels } from "@/features/guides/cystic-fibrosis/channels";
import { QUESTIONS, SOURCES } from "@/features/guides/cystic-fibrosis/content";
import { Guide, guideMetadata, Text } from "@/features/guides/guide";
import { Inheritance } from "@/features/guides/inheritance";
import { RemovedLetters } from "@/features/guides/removed-letters";

const VARIANT = "7-117559590-ATCT-A";

export const metadata = guideMetadata("/learn/cystic-fibrosis");

export default function CysticFibrosisGuide() {
  return (
    <Guide
      href="/learn/cystic-fibrosis"
      lead="Most of the gene is fine. Only three letters are gone. Find out why that is enough to make someone ill."
      opening={
        <RemovedLetters
          letters="GAAAATATCATCTTTGGTGTTTCC"
          from={11}
          count={3}
          caption="A piece of the CFTR gene. The crimson letters are missing in the most common cause of cystic fibrosis. The whole recipe has 4,443 letters."
        />
      }
      questions={QUESTIONS}
      links={[
        { href: `/variant/${VARIANT}`, name: "This variant, with its reports in ClinVar" },
        { href: "/gene/CFTR", name: "Other variants in CFTR" },
        { href: "/condition/C0010674", name: "Cystic fibrosis and its genes" },
      ]}
      sources={SOURCES}
      checkedOn="2026-12-31"
    >
      <Section title="CFTR lets salt out of the cell">
        <Text>
          <p>
            Your lungs and gut are lined with mucus. It has to be thin and slippery, and for that it
            needs water. The CFTR protein is a channel in the surface of the cell. It lets chloride,
            a part of salt, through. Water follows the salt.
          </p>
        </Text>
      </Section>

      <StoryBand
        variantId={VARIANT}
        title="Three letters gone, one amino acid lost"
        words="Cells read DNA in groups of three letters. Without the three letters, ATC and TTT turn into ATT. Both ATC and ATT stand for isoleucine, so only phenylalanine, number 508, is lost. The groups after it stay the same."
        note="You may know this change as F508del, delta F508 or ΔF508. F is the short code for phenylalanine, and del means deleted."
      />

      <Section
        title="The channel never reaches the surface"
        intro="This is the edge of one cell in the airway. Choose a channel and see where it goes."
        first
      >
        <Channels />
      </Section>

      <PlaceBand
        variantId={VARIANT}
        title="One of 1,480"
        label="3D drawing of the CFTR protein. Amino acid 508 is marked."
      >
        <p>
          The protein has 1,480 amino acids, and 1,479 of them are still there. But number 508 sits
          in a part that has to fold in exactly the right way. Without it, the channel can’t stay in
          the correct shape.
        </p>
      </PlaceBand>

      <Section title="What it does to the body" first>
        <Text>
          <p>
            Thick mucus clogs the airways, and germs grow in it. That leads to infections and, over
            time, to damaged lungs. Mucus can also block the pancreas, so that the body can’t digest
            food well.
          </p>
          <p>
            Cystic fibrosis used to be a deadly disease of childhood. With better treatment, many
            people with it now live well into adulthood.
          </p>
        </Text>
      </Section>

      <Section
        title="It takes two copies"
        intro="Everyone has two copies of CFTR, one from each parent. Pick what the parents have."
      >
        <Inheritance
          gene="CFTR"
          copyName="changed"
          meanings={{
            two: "Cystic fibrosis",
            one: "A carrier, generally healthy",
            none: "Neither ill nor a carrier",
          }}
        />
        <p className="mt-6 max-w-2xl text-ink-soft">
          The two changed copies don’t need to have the same change. More than 2,000 changes in CFTR
          can cause the disease.
        </p>
      </Section>

      <Section title="Medicine for the protein itself">
        <Text>
          <p>
            Older treatments clear the mucus and fight infections. Newer ones, called CFTR
            modulators, work on the channel. They help it to fold, to get to the surface and to
            open.
          </p>
          <p>
            They only work for certain changes in the gene. That is why doctors look at the exact
            letters first. For some people, no such medicine exists yet.
          </p>
        </Text>
      </Section>
    </Guide>
  );
}
