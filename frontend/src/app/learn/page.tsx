import type { Metadata } from "next";
import Link from "next/link";

import { ArrowRight } from "@/components/icons";
import { Reveal } from "@/components/reveal";
import { DnaStrand } from "@/features/dna-strand/dna-strand";
import {
  FIRST_EXON_LENGTH,
  HBB_CODING_SEQUENCE,
  SICKLE_CELL_LETTER,
} from "@/features/gene-playground/hbb";
import { GuideList } from "@/features/guides/guide-list";

export const metadata: Metadata = {
  title: "Learn",
  description: "Short guides that follow one real DNA change from the gene to the body.",
};

export default function LearnPage() {
  return (
    <>
      <div className="shell section-space">
        <h1 className="max-w-4xl animate-rise title-xl">Learn genetics from real changes</h1>
        <p className="mt-6 max-w-2xl animate-rise lead text-ink-soft [animation-delay:0.08s]">
          Each guide answers one question with real data, and you can try things yourself. Start
          anywhere.
        </p>
        <div className="mt-14 sm:mt-20">
          <GuideList as="h2" />
        </div>
      </div>

      <div className="flow-root bg-night text-on-night">
        <Reveal className="shell pt-16 lg:pt-24">
          <h2 className="max-w-3xl title-lg">New to DNA? Look inside it</h2>
          <p className="mt-4 max-w-2xl lead text-on-night-soft">
            Turn real shapes in 3D, copy a strand, and watch a cell read a gene.
          </p>
          <Link href="/dna" className="mt-8 button-main">
            Open Inside DNA
            <ArrowRight />
          </Link>
        </Reveal>
        <DnaStrand
          onNight
          letters={HBB_CODING_SEQUENCE.slice(0, FIRST_EXON_LENGTH)}
          changed={SICKLE_CELL_LETTER}
          label="A double strand of DNA with its letters"
          className="mt-10 mb-10 h-44 sm:h-60"
        />
      </div>
    </>
  );
}
