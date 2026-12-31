/**
 * The coding sequence of HBB, from start codon to stop codon, in reading direction.
 * Copied from MANE 1.5, transcript NM_000518.5. A versioned transcript never changes.
 */
export const HBB_CODING_SEQUENCE = [
  "ATGGTGCATCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAAC",
  "GTGGATGAAGTTGGTGGTGAGGCCCTGGGCAGGCTGCTGGTGGTCTACCCTTGGACCCAG",
  "AGGTTCTTTGAGTCCTTTGGGGATCTGTCCACTCCTGATGCTGTTATGGGCAACCCTAAG",
  "GTGAAGGCTCATGGCAAGAAAGTGCTCGGTGCCTTTAGTGATGGCCTGGCTCACCTGGAC",
  "AACCTCAAGGGCACCTTTGCCACACTGAGTGAGCTGCACTGTGACAAGCTGCACGTGGAT",
  "CCTGAGAACTTCAGGCTCCTGGGCAACGTGCTGGTCTGTGTGCTGGCCCATCACTTTGGC",
  "AAAGAATTCACCCCACCAGTGCAGGCTGCCTATCAGAAAGTGGTGGCTGGTGTGGCTAAT",
  "GCCCTGGCCCACAAGTATCACTAA",
].join("");

/** Coding parts of the three exons on chromosome 11. The gene is read from high to low numbers. */
const CODING_PARTS = [
  { from: 5227021, to: 5226930 },
  { from: 5226799, to: 5226577 },
  { from: 5225726, to: 5225598 },
];

/** How many letters of the code lie side by side in the DNA, before the first part that is cut out. */
export const FIRST_EXON_LENGTH = CODING_PARTS[0].from - CODING_PARTS[0].to + 1;

/** The letter that differs in sickle cell disease, counted from 0: c.20A>T. */
export const SICKLE_CELL_LETTER = 19;

const OPPOSITE: Record<string, string> = { A: "T", C: "G", G: "C", T: "A" };

/** The variant ID that the API uses for changing one letter. `index` counts from 0. */
export function hbbVariantId(index: number, letter: string): string {
  let rest = index;
  for (const { from, to } of CODING_PARTS) {
    const length = from - to + 1;
    if (rest < length) {
      const before = OPPOSITE[HBB_CODING_SEQUENCE[index]];
      return `11-${from - rest}-${before}-${OPPOSITE[letter]}`;
    }
    rest -= length;
  }
  throw new RangeError(`HBB has no coding letter ${index}`);
}
