import type { VariantEffect } from "@/lib/api/client";
import { formatCount, plural } from "@/lib/format";
import { AMINO_ACIDS } from "@/lib/science/genetic-code";

export type Mark = {
  from: number;
  to: number;
  /** The amino acid that must be at `from`. If the shape has another one there, we mark nothing. */
  expected: string | null;
};

/** The part of the usual protein that a change touches, with a sentence about it. */
export function describeMark(effect: VariantEffect): { mark: Mark | null; text: string } {
  const { consequence, proteinPosition, protein, substitution } = effect;
  const outside = {
    mark: null,
    text: "This change lies outside the part of the gene that becomes amino acids, so no place in the protein is marked.",
  };
  if (!proteinPosition || !protein) return outside;

  const last = protein.length;
  const at = formatCount(proteinPosition);
  const markFrom = (from: number, to = from): Mark => ({
    from,
    to: Math.min(to, last),
    expected: usualAminoAcid(effect, from),
  });

  switch (consequence) {
    case "missense_variant":
      return {
        mark: markFrom(proteinPosition),
        text: substitution
          ? `Amino acid ${at} is marked. It is usually ${lower(substitution.before.name)}, and this change puts ${lower(substitution.after.name)} there.`
          : `Amino acid ${at} is marked. This change puts another one there.`,
      };
    case "synonymous_variant":
      return {
        mark: proteinPosition <= last ? markFrom(proteinPosition) : null,
        text:
          proteinPosition <= last
            ? `Amino acid ${at} is marked. It stays the same.`
            : "The change is in the stop signal, which still works. All amino acids stay the same.",
      };
    case "stop_gained":
      return {
        mark: markFrom(proteinPosition, last),
        text: `The marked part would be missing: ${plural(last - proteinPosition + 1, "amino acid")}, from ${at} to the end.`,
      };
    case "frameshift_variant":
      return {
        mark: markFrom(proteinPosition, last),
        text: `The marked part, from amino acid ${at} to the end, would be replaced by different amino acids.`,
      };
    case "inframe_deletion":
    case "inframe_indel": {
      const [from, to] = removedPart(effect, proteinPosition);
      const part = from === to ? `Amino acid ${formatCount(from)}` : `The marked part`;
      const is = from === to ? "is marked. It" : `(${formatCount(from)} to ${formatCount(to)})`;
      const result = consequence === "inframe_deletion" ? "removed" : "replaced";
      return { mark: markFrom(from, to), text: `${part} ${is} would be ${result}.` };
    }
    case "inframe_insertion":
      return {
        mark: markFrom(Math.min(proteinPosition, last)),
        text: "The marked amino acid shows where new ones would be added.",
      };
    case "start_lost":
      return {
        mark: markFrom(1),
        text: "The first amino acid is marked. The cell usually starts building the protein there.",
      };
    case "stop_lost":
      return {
        mark: { from: last, to: last, expected: null },
        text: "The last amino acid is marked. The protein would carry on after it.",
      };
    case "splice_donor_variant":
    case "splice_acceptor_variant":
      if (proteinPosition > last) return outside;
      return {
        mark: markFrom(proteinPosition),
        text: `Amino acid ${at} is marked, because the splice signal is close to it in the gene. The change can affect more than this spot.`,
      };
    default:
      return outside;
  }
}

/** Reads the first and last amino acid from a name such as p.Glu746_Ala750del. */
function removedPart({ hgvsP, reading }: VariantEffect, position: number): [number, number] {
  const name = hgvsP?.match(/^p\.\(?[A-Z][a-z]{2}(\d+)(?:_[A-Z][a-z]{2}(\d+))?del/);
  if (name) return [Number(name[1]), Number(name[2] ?? name[1])];
  const removed = reading?.lengthAfter ? reading.lengthBefore - reading.lengthAfter : 1;
  return [position, position + Math.max(removed, 1) - 1];
}

function usualAminoAcid({ reading, substitution, proteinPosition }: VariantEffect, at: number) {
  const letter = reading?.before[at - reading.firstCodon]?.aminoAcid;
  if (letter) return AMINO_ACIDS[letter]?.short ?? null;
  return at === proteinPosition ? (substitution?.before.threeLetter ?? null) : null;
}

const lower = (name: string) => name.toLowerCase();
