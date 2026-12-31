/**
 * Plain-language answers, built from fixed sentences and the API's own fields.
 * They say what the change does. They never say whether it is harmful: only ClinVar does that.
 */

import type { ClassificationGroup, Consequence, VariantEffect } from "@/lib/api/client";
import { formatCount, plural } from "@/lib/format";
import { AMINO_ACIDS } from "@/lib/science/genetic-code";

export type Answer = { title: string; detail: string };

export function explain(effect: VariantEffect): Answer {
  const { consequence, proteinPosition, substitution, geneSymbol, place } = effect;
  const at = proteinPosition ? ` at position ${formatCount(proteinPosition)}` : "";

  switch (consequence) {
    case "missense_variant":
      return {
        title: substitution
          ? `${substitution.before.name} becomes ${substitution.after.name.toLowerCase()}`
          : "One amino acid is replaced",
        detail: `This change swaps one amino acid for another${at}${ofLength(effect)}.`,
      };
    case "synonymous_variant":
      return {
        title: "New letters, same protein",
        detail: `${sameMeaning(effect)}By the genetic code, the protein stays the same. In rare cases, such a change still disturbs how the gene is read.`,
      };
    case "stop_gained":
      return {
        title: "The protein stops early",
        detail: `This change creates a stop signal${at}. ${newLength(effect)}`,
      };
    case "frameshift_variant":
      return {
        title: "The reading frame shifts",
        detail: `DNA is read three letters at a time. This change moves every group after it, so the amino acids are different from${at || " here"} on. ${newLength(effect)}`,
      };
    case "inframe_deletion":
    case "inframe_insertion":
    case "inframe_indel":
      return changedLength(effect, at);
    case "start_lost":
      return {
        title: "The start signal is lost",
        detail:
          "The cell looks for this signal to begin making the protein. We can’t say from the letters alone what it does without it.",
      };
    case "stop_lost":
      return {
        title: "The stop signal is lost",
        detail:
          "The cell reads on past the usual end, so the protein becomes longer. We can’t say how much longer.",
      };
    case "splice_donor_variant":
    case "splice_acceptor_variant":
      return {
        title: "A splice signal changes",
        detail: `These letters mark where ${place?.region === "intron" ? `intron ${place.number}` : "an intron"} is cut out of the gene’s message. A change here can alter which parts are joined together.`,
      };
    case "intron_variant":
      return {
        title: "The change is inside an intron",
        detail: `${place?.number ? `Intron ${place.number}` : "An intron"} of ${geneSymbol} is cut out before the protein is made. The amino acids don’t change directly.`,
      };
    case "5_prime_UTR_variant":
      return {
        title: "The change is before the protein’s start",
        detail: `This part of ${geneSymbol} is copied, but not turned into amino acids. It can affect how much protein is made.`,
      };
    case "3_prime_UTR_variant":
      return {
        title: "The change is after the protein’s end",
        detail: `This part of ${geneSymbol} is copied, but not turned into amino acids. It can affect how much protein is made.`,
      };
    case "non_coding_transcript_variant":
      return {
        title: "This gene doesn’t make a protein",
        detail: `${geneSymbol} is copied into RNA, but not turned into amino acids. So there is no protein change to show.`,
      };
    case "upstream_gene_variant":
      return outside(geneSymbol, "before");
    case "downstream_gene_variant":
      return outside(geneSymbol, "after");
  }
}

function outside(gene: string, side: "before" | "after"): Answer {
  return {
    title: `The change is ${side} the gene`,
    detail: `It lies outside ${gene}, so it doesn’t change the protein’s amino acids. Letters outside a gene can help to turn it on or off.`,
  };
}

function ofLength({ reading }: VariantEffect): string {
  return reading ? ` of ${formatCount(reading.lengthBefore)}` : "";
}

function sameMeaning({ reading, substitution }: VariantEffect): string {
  if (!reading || substitution) return "";
  const index = reading.before.findIndex((codon, i) => codon.letters !== reading.after[i]?.letters);
  const [before, after] = [reading.before[index], reading.after[index]];
  if (!before || !after || before.aminoAcid !== after.aminoAcid) return "";
  const name = AMINO_ACIDS[before.aminoAcid]?.name.toLowerCase();
  return name ? `${before.letters} and ${after.letters} both stand for ${name}. ` : "";
}

function newLength({ reading }: VariantEffect): string {
  if (!reading) return "";
  const { lengthBefore, lengthAfter } = reading;
  if (lengthAfter === null) return "We can’t say where the protein would end.";
  return `The protein would end after ${plural(lengthAfter, "amino acid")} instead of ${formatCount(lengthBefore)}.`;
}

function changedLength({ consequence, reading }: VariantEffect, at: string): Answer {
  const difference = reading?.lengthAfter == null ? 0 : reading.lengthAfter - reading.lengthBefore;
  const amount = Math.abs(difference);
  const rest = "The rest of the protein is read as usual.";
  if (difference < 0) {
    return {
      title: amount === 1 ? "One amino acid goes missing" : `${amount} amino acids go missing`,
      detail: `The protein is ${plural(amount, "amino acid")} shorter${at}. ${rest}`,
    };
  }
  if (difference > 0) {
    return {
      title: amount === 1 ? "One amino acid is added" : `${amount} amino acids are added`,
      detail: `The protein is ${plural(amount, "amino acid")} longer${at}. ${rest}`,
    };
  }
  const verb = { inframe_deletion: "removed", inframe_insertion: "added" }[consequence as string];
  return {
    title: verb ? `Amino acids are ${verb}` : "Amino acids are replaced",
    detail: `The change is${at || " inside the protein"}. ${rest}`,
  };
}

export const CONSEQUENCES: Record<Consequence, string> = {
  missense_variant: "Amino acid replaced",
  synonymous_variant: "Same amino acid",
  stop_gained: "Early stop",
  stop_lost: "Stop lost",
  start_lost: "Start lost",
  frameshift_variant: "Frame shifted",
  inframe_deletion: "Amino acids removed",
  inframe_insertion: "Amino acids added",
  inframe_indel: "Amino acids exchanged",
  splice_donor_variant: "Splice signal (start of intron)",
  splice_acceptor_variant: "Splice signal (end of intron)",
  intron_variant: "In an intron",
  "5_prime_UTR_variant": "Before the protein’s start",
  "3_prime_UTR_variant": "After the protein’s end",
  non_coding_transcript_variant: "No protein made",
  upstream_gene_variant: "Before the gene",
  downstream_gene_variant: "After the gene",
};

export const CLASSIFICATIONS: Record<ClassificationGroup, string> = {
  pathogenic: "Pathogenic or likely",
  uncertain: "Uncertain",
  conflicting: "Conflicting",
  benign: "Benign or likely",
  other: "Other",
};

/** "HBB p.Glu7Val", or the DNA name for changes outside the protein. */
export function shortName(effect: VariantEffect | undefined, id: string): string {
  if (!effect) return id;
  const change = effect.hgvsP ?? effect.hgvsC;
  return change ? `${effect.geneSymbol} ${change}` : `${effect.geneSymbol} ${id}`;
}
