import type { VariantEffect } from "@/lib/api/client";
import { formatCount } from "@/lib/format";
import { AMINO_ACIDS } from "@/lib/science/genetic-code";
import { alignCodons, type Column } from "./align";
import { explain } from "./wording";

export type Step = { name: "DNA" | "Codons" | "Amino acids" | "Protein" | "Place"; text: string };

export function columnsFor(effect: VariantEffect): Column[] {
  if (!effect.reading) return [];
  return alignCodons(effect.reading, effect.consequence === "frameshift_variant");
}

/** The steps that apply to this variant. A change outside the protein has only one. */
export function stepsFor(effect: VariantEffect): Step[] {
  const { reading, geneSymbol, readingRef, readingAlt, consequence } = effect;
  if (!reading) {
    return effect.place ? [{ name: "Place", text: explain(effect).detail }] : [];
  }
  const columns = columnsFor(effect);
  const changed = columns.filter((column) => column.changed);
  const [first] = changed;
  // Lines that meet again must not look like good news.
  const rejoins = columns.length > 0 && !columns[columns.length - 1].changed;
  const caution = rejoins
    ? " Then the lines meet again. That alone doesn’t mean the change is harmless."
    : "";
  const old = first?.before ? AMINO_ACIDS[first.before.aminoAcid]?.name : null;
  const now = first?.after ? AMINO_ACIDS[first.after.aminoAcid]?.name : null;

  return [
    {
      name: "DNA",
      text: `${changeInWords(readingRef, readingAlt)} in ${geneSymbol}. The grey line is the usual gene. The crimson line is this variant.`,
    },
    {
      name: "Codons",
      text:
        consequence === "frameshift_variant"
          ? "Cells read DNA in groups of three, called codons. From here on, the groups begin at a different letter."
          : first?.before && first.after
            ? `Cells read DNA in groups of three, called codons. Here ${first.before.letters} becomes ${first.after.letters}.`
            : "Cells read DNA in groups of three, called codons. Here a whole group is added or lost.",
    },
    {
      name: "Amino acids",
      text:
        consequence === "synonymous_variant"
          ? `Each codon stands for one amino acid. Both of these stand for ${old?.toLowerCase()}, so the protein stays the same.${caution}`
          : consequence === "missense_variant" && old && now
            ? `Each codon stands for one amino acid. ${old} becomes ${now.toLowerCase()}.${caution}`
            : consequence === "stop_gained"
              ? "Each codon stands for one amino acid, or for “stop”. Here a stop signal appears."
              : `Each codon stands for one amino acid. ${explain(effect).title}.${caution}`,
    },
    {
      name: "Protein",
      text: effect.proteinPosition
        ? `This is the whole protein. The change begins at amino acid ${formatCount(effect.proteinPosition)}.`
        : "This is the whole protein.",
    },
  ];
}

function changeInWords(removed: string, added: string): string {
  const count = (letters: string) =>
    letters.length === 1 ? `One letter (${letters})` : `${letters.length} letters`;
  if (removed.length === 1 && added.length === 1) {
    return `One letter changes from ${removed} to ${added}`;
  }
  if (added === "") return `${count(removed)} ${removed.length === 1 ? "is" : "are"} missing`;
  if (removed === "") return `${count(added)} ${added.length === 1 ? "is" : "are"} added`;
  return `${count(removed)} ${removed.length === 1 ? "is" : "are"} replaced by ${added.length === 1 ? `one (${added})` : added.length}`;
}
