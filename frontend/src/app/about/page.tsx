import type { Metadata } from "next";
import Link from "next/link";

import { Section } from "@/components/section";
import { SearchBox } from "@/features/search/search-box";

export const metadata: Metadata = {
  title: "About",
  description: "Codonpath explains what a change in human DNA does, for students and teachers.",
};

export default function AboutPage() {
  return (
    <>
      <div className="shell section-space">
        <h1 className="max-w-5xl title-xl">
          Genetics is easier to understand when you can see the change
        </h1>
        <p className="mt-8 max-w-2xl lead text-ink-soft">
          The facts about genetic variants are public, but they are spread over several databases
          written for experts. Codonpath puts them on one page and draws the path from DNA to
          protein.
        </p>
      </div>
      <Section title="Who it’s for">
        <p className="max-w-2xl lead">
          Students who meet their first mutation in a textbook, and the teachers who explain it. In
          a classroom, press Present on any variant to show it on the full screen.
        </p>
      </Section>
      <Section title="How the answers are written">
        <p className="max-w-2xl lead">
          The sentences are fixed templates filled with real data. No AI writes them, so they can’t
          invent a fact.{" "}
          <Link href="/data" className="text-link">
            See the sources and their limits
          </Link>
        </p>
      </Section>
      <Section title="Not medical advice">
        <p className="max-w-2xl lead">
          Please don’t use this site to decide about your health. If you have a question about a
          test result, talk to a doctor or a genetic counsellor.
        </p>
      </Section>
      <div className="bg-crimson text-white">
        <div className="shell grid grid-cols-1 items-end gap-x-16 gap-y-8 py-16 lg:grid-cols-2 lg:py-20">
          <h2 className="title-lg">Try it with a gene you know</h2>
          <SearchBox onCrimson />
        </div>
      </div>
    </>
  );
}
