import { connection } from "next/server";

import { Late } from "@/components/late";
import { Section } from "@/components/section";
import { Stars } from "@/features/evidence/stars";
import { Guide, guideMetadata, Text } from "@/features/guides/guide";
import { HundredDots } from "@/features/guides/hundred-dots";
import { AnswerBars } from "@/features/guides/uncertain-results/answer-bars";
import { getAnswers } from "@/features/guides/uncertain-results/answers";
import { ClassScale } from "@/features/guides/uncertain-results/class-scale";
import { QUESTIONS, SOURCES } from "@/features/guides/uncertain-results/content";

const STARS = [
  { count: 4, text: "It is part of a guideline for doctors" },
  { count: 3, text: "A group of experts has reviewed it" },
  { count: 2, text: "Several laboratories agree" },
  { count: 1, text: "One laboratory explained its answer, or several disagree" },
  { count: 0, text: "Nobody explained how they reached the answer" },
];

export const metadata = guideMetadata("/learn/uncertain-results");

export default function UncertainResultsGuide() {
  return (
    <Guide
      href="/learn/uncertain-results"
      lead="A genetic test can find a change that nobody understands yet. That sounds worrying, but it is common, and it has a clear meaning."
      opening={<ClassScale />}
      questions={QUESTIONS}
      links={[
        { href: "/gene/BRCA1", name: "All variants in BRCA1" },
        { href: "/data", name: "Our sources, and what we can’t know" },
      ]}
      sources={SOURCES}
      checkedOn="2026-12-31"
    >
      <Section title="How experts decide">
        <Text>
          <p>
            They collect clues. Is the change common in healthy people? Does it run with the disease
            in families? What does it do to the protein, and has someone tested that in a
            laboratory?
          </p>
          <p>
            If the clues are few, or point in different directions, the honest answer is
            “uncertain”.
          </p>
        </Text>
      </Section>

      <Section
        title="Some changes are harder to judge"
        intro="These are ClinVar’s real answers for one gene, BRCA1."
      >
        <Late fallback={<div className="h-96" role="status" aria-label="Loading" />}>
          <Answers />
        </Late>
      </Section>

      <Section
        title="Answers can change"
        intro="Each dot stands for one uncertain variant in a large study of cancer genes."
      >
        <HundredDots
          groups={[
            { count: 7, name: "Later found to be harmless, or probably so", look: "striped" },
            { count: 1, name: "Later found to be harmful, or probably so", look: "dark" },
          ]}
          rest="Still uncertain"
        />
        <Text className="mt-10">
          <p>
            Between 2006 and 2018, a laboratory gave 2,048 of 26,670 uncertain variants a clearer
            answer. In 91 of 100 of those cases, the change was harmless or probably harmless.
          </p>
        </Text>
      </Section>

      <Section
        title="Look at the stars"
        intro="ClinVar collects answers from many laboratories. Its stars show how well an answer was reviewed, not how serious it is."
      >
        <ul className="border-t border-ink">
          {STARS.map(({ count, text }) => (
            <li
              key={count}
              className="grid gap-x-8 gap-y-1 border-b border-line py-4 sm:grid-cols-[6rem_1fr]"
            >
              <Stars count={count} />
              {text}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="If you get this result">
        <Text>
          <p>
            An uncertain result doesn’t confirm a disease, and it doesn’t rule one out. The rules
            for laboratories say that it shouldn’t be used to decide on treatment.
          </p>
          <p>
            Ask the doctor or genetic counsellor whether the laboratory will tell you if the answer
            changes. It can take years, but many answers do become clear.
          </p>
        </Text>
      </Section>
    </Guide>
  );
}

async function Answers() {
  await connection();
  const result = await getAnswers("BRCA1");
  if (!result.ok) return <p className="lead">{result.message}</p>;
  return <AnswerBars {...result.data} />;
}
