"use client";

import { useState } from "react";

import { formatDate } from "@/lib/format";
import { BarList } from "../bar-list";
import { Choice } from "../choice";
import type { GeneAnswers, KindOfChange } from "./answers";

const KINDS: { value: KindOfChange; name: string }[] = [
  { value: "missense_variant", name: "One amino acid replaced" },
  { value: "synonymous_variant", name: "Silent" },
  { value: "frameshift_variant", name: "Reading shifted" },
];

const TEXT: Record<KindOfChange, string> = {
  missense_variant:
    "The hardest kind to judge. One new amino acid can break a protein or make no difference, so most answers are uncertain or disputed.",
  synonymous_variant:
    "The protein stays the same by the genetic code, so most of these changes are judged harmless.",
  frameshift_variant:
    "Nearly everything after the change is lost. That makes the answer much clearer.",
};

/** ClinVar's answers for BRCA1, for one kind of change at a time. */
export function AnswerBars({ counts, version }: GeneAnswers) {
  const [kind, setKind] = useState<KindOfChange>("missense_variant");
  const { pathogenic = 0, uncertain = 0, conflicting = 0, benign = 0, other = 0 } = counts[kind];
  return (
    <figure>
      <Choice label="Kind of change in BRCA1" options={KINDS} value={kind} onChange={setKind} />
      <div className="mt-10" aria-live="polite">
        <BarList
          rows={[
            { name: "Pathogenic or likely pathogenic", value: pathogenic },
            { name: "Uncertain", value: uncertain },
            { name: "Laboratories disagree", value: conflicting },
            { name: "Benign or likely benign", value: benign },
            ...(other > 0 ? [{ name: "Other", value: other }] : []),
          ]}
        />
        <p className="mt-8 min-h-24 max-w-2xl border-t border-ink pt-5 lead">{TEXT[kind]}</p>
      </div>
      <figcaption className="mt-3 text-sm text-ink-soft">
        Variants with an answer for the inherited change. Source: ClinVar
        {version && `, ${formatDate(version)}`}.
      </figcaption>
    </figure>
  );
}
