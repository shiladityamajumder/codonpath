import { splitCodons, translate } from "@/lib/science/genetic-code";

/** The first 180 of the 5,592 coding letters of BRCA1. Source: MANE 1.5, NM_007294.4. */
export const BRCA1_START =
  "ATGGATTTATCTGCTCTTCGCGTTGAAGAAGTACAAAATGTCATTAATGCTATGCAGAAAATCTTAGAGTGTCCCATCTGTCTGGAGTTGATCAAGGAACCTGTCTCCACAAAGTGTGACCACATATTTTGCAAATTTTGCATGCTGAAACTTCTCAACCAGAAGAAAGGGCCTTCACAG";

/** The variant c.68_69del removes letters 68 and 69. */
export const FIRST_REMOVED = 68;
/** The drawing begins at this amino acid. */
export const FIRST_SHOWN = 20;
const MOST_SHOWN = 24;

export type ReadCodon = { letters: string; aminoAcid: string; isNew: boolean };

/** How a cell reads BRCA1 when some letters are missing, up to the first stop signal. */
export function readWithout(count: number): { codons: ReadCodon[]; stopsAt: number | null } {
  const start = FIRST_REMOVED - 1;
  const read = (sequence: string) =>
    splitCodons(sequence.slice((FIRST_SHOWN - 1) * 3)).map((letters) => ({
      letters,
      aminoAcid: translate(letters),
    }));
  const usual = read(BRCA1_START);
  const changed = read(BRCA1_START.slice(0, start) + BRCA1_START.slice(start + count));
  const stop = changed.findIndex(({ aminoAcid }) => aminoAcid === "*");
  const isInStep = count % 3 === 0;
  const touched = Math.floor(start / 3) + 1 - FIRST_SHOWN;

  const codons = changed.slice(0, stop < 0 ? MOST_SHOWN : stop + 1).map((codon, index) => ({
    ...codon,
    isNew: isInStep
      ? count > 0 && index === touched && codon.letters !== usual[index].letters
      : index >= touched,
  }));
  return { codons, stopsAt: stop < 0 ? null : FIRST_SHOWN + stop };
}
