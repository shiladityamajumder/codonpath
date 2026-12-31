import Link from "next/link";

import { Section } from "@/components/section";
import { Guide, guideMetadata, Text } from "@/features/guides/guide";
import { QUESTIONS, SOURCES } from "@/features/guides/milk/content";
import { LactaseMap } from "@/features/guides/milk/lactase-map";
import { Milk } from "@/features/guides/milk/milk-switch";

const VARIANT = "2-135851076-G-A";

/** Three changes near the same place, found in East Africa. */
const OTHERS = [
  { id: "2-135851073-G-C", name: "C → G, 3 letters away" },
  { id: "2-135851081-A-C", name: "T → G, 5 letters away" },
  { id: "2-135851176-C-G", name: "G → C, 100 letters away" },
];

export const metadata = guideMetadata("/learn/milk");

export default function MilkGuide() {
  return (
    <Guide
      href="/learn/milk"
      lead="Not every change in DNA causes a disease, and not every change is inside the gene it affects. This one does something useful from a distance."
      opening={<LactaseMap />}
      questions={QUESTIONS}
      links={[
        { href: `/variant/${VARIANT}`, name: "This variant, with its reports in ClinVar" },
        { href: "/gene/LCT", name: "Variants inside the lactase gene" },
      ]}
      sources={SOURCES}
      checkedOn="2026-12-31"
    >
      <Section title="Lactase cuts milk sugar">
        <Text>
          <p>
            Milk contains a sugar called lactose. It is too big for the gut to take up. Lactase, a
            protein in the wall of the small intestine, cuts it into two smaller sugars.
          </p>
          <p>
            Babies live on milk, so they make a lot of lactase. After early childhood, most people
            make less and less. That isn’t an illness. It is how most human bodies work.
          </p>
        </Text>
      </Section>

      <Section
        title="A switch that stays on"
        intro="Choose an age, and how many copies have the letter T. Everyone has two copies."
      >
        <Milk />
      </Section>

      <Section title="How can a letter outside the gene matter?">
        <Text>
          <p>
            A gene has a recipe, and it also needs signals that say when to use it. Some of those
            signals are far away. The one for lactase lies inside MCM6, a gene with a different job.
          </p>
          <p>
            In the laboratory, a piece of DNA with the letter T turned the lactase gene up more than
            the same piece with C. The lactase protein itself is the same with both letters.
          </p>
        </Text>
        <p className="mt-6 max-w-2xl text-ink-soft">
          Scientific papers call this change −13910 C/T, because they count backwards from the start
          of the lactase gene.
        </p>
      </Section>

      <Section title="It happened more than once">
        <Text>
          <p>
            The letter T is common in Europe. In East Africa, scientists found three other letters
            that do the same, all within 100 letters of this one. They came up separately.
          </p>
          <p>
            One of them spread quickly over the past 7,000 years or so. In a group that keeps
            cattle, being able to drink milk was a real advantage.
          </p>
        </Text>
        <ul className="mt-8 border-t border-line">
          {OTHERS.map(({ id, name }) => (
            <li key={id} className="border-b border-line py-4">
              <Link href={`/variant/${id}`} className="text-link">
                {name}
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Can you eat dairy without it?">
        <Text>
          <p>
            Often, yes. Most people keep a little lactase and can have some milk without trouble.
            Cheese and yogurt are easier, because much of the milk sugar is gone by the time you eat
            them.
          </p>
        </Text>
      </Section>
    </Guide>
  );
}
