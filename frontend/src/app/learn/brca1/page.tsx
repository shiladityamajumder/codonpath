import { Section } from "@/components/section";
import { StoryBand } from "@/features/guides/bands";
import { QUESTIONS, SOURCES } from "@/features/guides/brca1/content";
import { ReadingFrame } from "@/features/guides/brca1/reading-frame";
import { Risk } from "@/features/guides/brca1/risk";
import { Guide, guideMetadata, Text } from "@/features/guides/guide";
import { RemovedLetters } from "@/features/guides/removed-letters";

const VARIANT = "17-43124027-ACT-A";

export const metadata = guideMetadata("/learn/brca1");

export default function Brca1Guide() {
  return (
    <Guide
      href="/learn/brca1"
      lead="Two letters are missing near the start of a long gene. See why that ruins the rest, and what it means for the people who inherit it."
      opening={
        <RemovedLetters
          letters="AAAATCTTAGAGTGTCCCATC"
          from={10}
          count={2}
          caption="A piece of the BRCA1 gene. The two crimson letters are missing in this variant. The whole recipe has 5,592 letters."
        />
      }
      questions={QUESTIONS}
      links={[
        { href: `/variant/${VARIANT}`, name: "This variant, with its reports in ClinVar" },
        { href: "/gene/BRCA1", name: "Other variants in BRCA1" },
      ]}
      sources={SOURCES}
      checkedOn="2026-12-31"
    >
      <Section title="BRCA1 helps to repair DNA">
        <Text>
          <p>
            DNA breaks all the time, for example through radiation or when a cell divides. The BRCA1
            protein helps to mend those breaks. That keeps cells from collecting damage and growing
            out of control.
          </p>
        </Text>
      </Section>

      <StoryBand
        variantId={VARIANT}
        title="Two letters gone, and the reading shifts"
        words="Cells read DNA in groups of three letters. After two missing letters, every group begins in a new place. Soon a stop signal appears, and the protein would end after 38 of 1,863 amino acids."
        note="Older papers call this change 185delAG. They began counting at an earlier letter of the gene. Today it is written c.68_69del."
      />

      <Section
        title="Why the number matters"
        intro="Take letters out of the real gene. Crimson groups are different from the usual ones."
        first
      >
        <ReadingFrame />
        <p className="mt-6 max-w-2xl text-ink-soft">
          A cell can also notice the early stop. Then it makes no protein at all from this copy.
        </p>
      </Section>

      <Section title="The second copy still works">
        <Text>
          <p>
            Everyone has two copies of BRCA1. People who inherit a harmful change nearly always have
            one usual copy too, and that is enough to protect a cell.
          </p>
          <p>
            But that copy can also be damaged during a lifetime. A cell that has lost both can’t
            repair its DNA well, and it can turn into cancer. This is why the change raises a risk
            and doesn’t cause cancer by itself.
          </p>
        </Text>
      </Section>

      <Section
        title="A risk, not a fate"
        intro="Each dot stands for one woman. The numbers are for a whole lifetime."
      >
        <Risk />
        <p className="mt-6 max-w-2xl text-ink-soft">
          Harmful changes in BRCA1 also raise the risk of some other cancers, such as prostate and
          pancreatic cancer. Men can have these changes and pass them on.
        </p>
      </Section>

      <Section title="In families">
        <Text>
          <p>
            Each child of a parent with the change has a chance of 1 in 2 to inherit it. About 1 in
            400 people have a harmful change in BRCA1 or BRCA2. In people with Ashkenazi Jewish
            ancestors, it is about 1 in 50.
          </p>
        </Text>
      </Section>

      <Section title="What people can do">
        <Text>
          <p>
            Knowing about the change gives people choices. They can start screening earlier and have
            it more often. Some choose an operation or medicine that lowers the risk.
          </p>
          <p>
            Each choice has benefits and downsides. If this is about you or your family, a genetic
            counsellor can explain what it means in your case.
          </p>
        </Text>
      </Section>
    </Guide>
  );
}
