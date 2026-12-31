import { HBB_CODING_SEQUENCE, SICKLE_CELL_LETTER } from "@/features/gene-playground/hbb";
import { AMINO_ACIDS, splitCodons, translate } from "@/lib/science/genetic-code";

/** How many codons the drawing reads, and how many more it shows to come. */
export const READ = 12;
const TO_COME = 6;

export const PROTEIN_LENGTH = HBB_CODING_SEQUENCE.length / 3 - 1;

export type Codon = { dna: string; rna: string; short: string; name: string; isChanged: boolean };

/** The start of HBB as a cell reads it, with or without the sickle cell letter. */
export function readStart(isSickle: boolean): Codon[] {
  const letters = isSickle
    ? HBB_CODING_SEQUENCE.slice(0, SICKLE_CELL_LETTER) +
      "T" +
      HBB_CODING_SEQUENCE.slice(SICKLE_CELL_LETTER + 1)
    : HBB_CODING_SEQUENCE;
  return splitCodons(letters)
    .slice(0, READ + TO_COME)
    .map((dna, index) => ({
      dna,
      rna: dna.replaceAll("T", "U"),
      ...AMINO_ACIDS[translate(dna)],
      isChanged: isSickle && index === Math.floor(SICKLE_CELL_LETTER / 3),
    }));
}

export function describe({ rna, name, isChanged }: Codon, index: number): string {
  if (index === 0) {
    return `${rna} is the start signal, and stands for ${name.toLowerCase()}. In this protein, it is cut off again later.`;
  }
  if (isChanged) return `${rna}, where most people have GAG. The cell adds valine, not glutamate.`;
  if (index === READ - 1) {
    return `${rna} stands for ${name.toLowerCase()}. The cell goes on like this until the stop signal, after ${PROTEIN_LENGTH} amino acids.`;
  }
  return `${rna} stands for ${name.toLowerCase()}.`;
}
