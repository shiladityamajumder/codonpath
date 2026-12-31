import { AMINO_ACIDS, translate } from "@/lib/science/genetic-code";

export type Edit = { codon: number; place: number; letter: string };

/** What changing one letter does to the protein. `codons` ends with the stop codon. */
export function describeEdit(codons: string[], { codon, place, letter }: Edit) {
  const before = codons[codon - 1];
  const after = before.slice(0, place) + letter + before.slice(place + 1);
  const [oldAcid, newAcid] = [before, after].map(translate);
  const names = { from: AMINO_ACIDS[oldAcid].name, to: AMINO_ACIDS[newAcid].name };
  return { before, after, isChanged: before !== after, names, sentence: sentence() };

  function sentence(): string {
    if (before === after) return "This is the usual letter. Pick another one to change it.";
    if (oldAcid === newAcid) {
      return oldAcid === "*"
        ? "Still a stop signal. The protein stays the same."
        : `Both codes stand for ${names.from.toLowerCase()}. The protein stays the same.`;
    }
    if (codon === 1) return "The start signal is lost. The cell may not make this protein.";
    if (newAcid === "*") {
      return `A stop signal. The protein would end after ${codon - 1} of ${codons.length - 1} amino acids.`;
    }
    if (oldAcid === "*") return "The stop signal is lost. The protein would become longer.";
    if (codon === 7 && newAcid === "V") return "This is the change behind sickle cell disease.";
    return `Amino acid ${codon} of ${codons.length - 1} is replaced.`;
  }
}
