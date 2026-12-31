import type { Edit } from "@/features/gene-playground/effect";
import { HBB_CODING_SEQUENCE } from "@/features/gene-playground/hbb";
import { LETTERS, splitCodons, translate } from "@/lib/science/genetic-code";

export const CODONS = splitCodons(HBB_CODING_SEQUENCE);

export const EFFECTS = {
  same: "The protein stays the same",
  replaced: "One amino acid is replaced",
  signal: "A start or stop signal appears or is lost",
};
export type Effect = keyof typeof EFFECTS;
export type Counts = Record<Effect, number>;

/** What changing one letter does, by the genetic code. */
export function effectOf({ codon, place, letter }: Edit): Effect {
  const before = CODONS[codon - 1];
  const after = before.slice(0, place) + letter + before.slice(place + 1);
  const [oldAcid, newAcid] = [translate(before), translate(after)];
  if (codon === 1) return "signal";
  if (oldAcid === newAcid) return "same";
  return oldAcid === "*" || newAcid === "*" ? "signal" : "replaced";
}

/** Every way to change one letter of HBB: three other letters at each place. */
export const ALL_EDITS: Edit[] = CODONS.flatMap((before, index) =>
  [0, 1, 2].flatMap((place) =>
    LETTERS.filter((letter) => letter !== before[place]).map((letter) => ({
      codon: index + 1,
      place,
      letter,
    })),
  ),
);

export function count(edits: Edit[], start: Counts = { same: 0, replaced: 0, signal: 0 }): Counts {
  const counts = { ...start };
  for (const edit of edits) counts[effectOf(edit)]++;
  return counts;
}

export const randomEdits = (amount: number): Edit[] =>
  Array.from({ length: amount }, () => ALL_EDITS[Math.floor(Math.random() * ALL_EDITS.length)]);
