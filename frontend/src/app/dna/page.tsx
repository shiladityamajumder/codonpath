import type { Metadata } from "next";
import Link from "next/link";

import { ArrowRight } from "@/components/icons";
import { Reveal } from "@/components/reveal";
import { Section } from "@/components/section";
import { Copying } from "@/features/dna/copying";
import { MoleculePicker } from "@/features/dna/molecule-viewer";
import { ReadingMachine } from "@/features/dna/reading-machine";
import { SizeList } from "@/features/dna/size-list";
import { SOURCES } from "@/features/dna/sources";
import { DnaStrand } from "@/features/dna-strand/dna-strand";
import {
  FIRST_EXON_LENGTH,
  HBB_CODING_SEQUENCE,
  SICKLE_CELL_LETTER,
} from "@/features/gene-playground/hbb";
import { GuideSources } from "@/features/guides/guide-sources";

export const metadata: Metadata = {
  title: "Inside DNA",
  description:
    "Turn real DNA in 3D, watch it being copied, and see how a cell reads a gene letter by letter.",
};

const NEXT = [
  { href: "/learn/sickle-cell", name: "See what one changed letter can do" },
  { href: "/explore", name: "Find a gene on its chromosome" },
  { href: "/", name: "Change a letter yourself" },
];

export default function DnaPage() {
  return (
    <article>
      <div className="reading-line" aria-hidden />
      <div className="shell pt-12 lg:pt-20">
        <h1 className="max-w-5xl animate-rise title-xl">Inside DNA</h1>
        <p className="mt-6 max-w-2xl animate-rise lead text-ink-soft [animation-delay:0.08s]">
          What it looks like, how it is copied, and how a cell reads it. Everything here can be
          turned, pulled or played.
        </p>
      </div>
      <figure className="pt-14 pb-20 lg:pb-28">
        <DnaStrand
          letters={HBB_CODING_SEQUENCE.slice(0, FIRST_EXON_LENGTH)}
          changed={SICKLE_CELL_LETTER}
          label="A double strand of DNA with its letters. One pair is marked."
          className="h-60 sm:h-80"
        />
        <figcaption className="shell mt-8 text-ink-soft">
          Pull it sideways to turn it. A always pairs with T, and C with G, so each strand tells you
          the letters of the other. These are from HBB, a gene for hemoglobin.
        </figcaption>
      </figure>

      <div className="bg-night text-on-night">
        <Reveal className="shell section-space">
          <h2 className="max-w-3xl title-lg">Real shapes, measured in laboratories</h2>
          <p className="mt-4 mb-10 max-w-2xl text-on-night-soft">
            Scientists worked out where the atoms are. DNA is light, proteins are teal.
          </p>
          <MoleculePicker />
        </Reveal>
      </div>

      <Section
        title="How much of it there is"
        intro="Six feet of it are packed into the nucleus of a cell."
        first
      >
        <SizeList />
      </Section>

      <div className="border-t border-line pt-16 pb-20 lg:pt-24 lg:pb-28">
        <Reveal className="shell mb-6">
          <h2 className="max-w-3xl title-lg">One becomes two</h2>
          <p className="mt-4 max-w-2xl lead text-ink-soft">
            Before a cell divides, it copies its DNA. The two strands come apart, and each gets a
            new partner. So every copy is half old and half new.
          </p>
        </Reveal>
        <Copying />
        <p className="shell mt-6 text-ink-soft">
          Simplified: in a cell, one of the new strands is made in short pieces, which are then
          joined.
        </p>
      </div>

      <div className="bg-night text-on-night">
        <Reveal className="shell section-space">
          <h2 className="max-w-3xl title-lg">From letters to protein</h2>
          <p className="mt-4 mb-10 max-w-2xl text-on-night-soft">
            A cell first makes a copy of the gene, called RNA. Then a ribosome reads it, three
            letters at a time, and adds one amino acid for each group.
          </p>
          <ReadingMachine />
        </Reveal>
      </div>

      <Section title="Where to go next" first>
        <Reveal as="ul" each className="border-t border-line">
          {NEXT.map(({ href, name }) => (
            <li key={href} className="row-line border-b border-line">
              <Link
                href={href}
                className="group flex items-center justify-between gap-6 py-5 text-xl font-medium tracking-tight transition-colors hover:text-crimson"
              >
                {name}
                <ArrowRight className="size-5 shrink-0 text-crimson transition-transform group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
        </Reveal>
      </Section>
      <GuideSources sources={SOURCES} checkedOn="2026-12-31" subject="page" />
    </article>
  );
}
