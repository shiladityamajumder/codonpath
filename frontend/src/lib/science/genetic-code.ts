/** The standard genetic code: which amino acid each group of three letters stands for. */

export const LETTERS = ["A", "C", "G", "T"] as const;
export type Letter = (typeof LETTERS)[number];

export const AMINO_ACIDS: Record<string, { short: string; name: string }> = {
  A: { short: "Ala", name: "Alanine" },
  C: { short: "Cys", name: "Cysteine" },
  D: { short: "Asp", name: "Aspartate" },
  E: { short: "Glu", name: "Glutamate" },
  F: { short: "Phe", name: "Phenylalanine" },
  G: { short: "Gly", name: "Glycine" },
  H: { short: "His", name: "Histidine" },
  I: { short: "Ile", name: "Isoleucine" },
  K: { short: "Lys", name: "Lysine" },
  L: { short: "Leu", name: "Leucine" },
  M: { short: "Met", name: "Methionine" },
  N: { short: "Asn", name: "Asparagine" },
  P: { short: "Pro", name: "Proline" },
  Q: { short: "Gln", name: "Glutamine" },
  R: { short: "Arg", name: "Arginine" },
  S: { short: "Ser", name: "Serine" },
  T: { short: "Thr", name: "Threonine" },
  U: { short: "Sec", name: "Selenocysteine" },
  V: { short: "Val", name: "Valine" },
  W: { short: "Trp", name: "Tryptophan" },
  Y: { short: "Tyr", name: "Tyrosine" },
  "*": { short: "Stop", name: "Stop" },
};

// One amino acid per codon, with the letters counted in the order T, C, A, G.
const ORDER = "TCAG";
const CODE = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG";

export function translate(codon: string): string {
  const [first, second, third] = [...codon].map((letter) => ORDER.indexOf(letter));
  return CODE[first * 16 + second * 4 + third];
}

export function splitCodons(sequence: string): string[] {
  return sequence.match(/.{3}/g) ?? [];
}
