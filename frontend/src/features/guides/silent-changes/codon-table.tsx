import { AMINO_ACIDS, LETTERS, translate } from "@/lib/science/genetic-code";

/** Every amino acid with all of its codons, the ones with most codons first. */
export function codonsByAminoAcid(): { aminoAcid: string; codons: string[] }[] {
  const groups = new Map<string, string[]>();
  for (const first of LETTERS)
    for (const second of LETTERS)
      for (const third of LETTERS) {
        const codon = first + second + third;
        const aminoAcid = translate(codon);
        groups.set(aminoAcid, [...(groups.get(aminoAcid) ?? []), codon]);
      }
  return [...groups]
    .map(([aminoAcid, codons]) => ({ aminoAcid, codons }))
    .sort((a, b) => b.codons.length - a.codons.length);
}

export function CodonTable() {
  return (
    <figure>
      <ul className="gap-x-10 border-t border-ink sm:columns-2 lg:columns-3">
        {codonsByAminoAcid().map(({ aminoAcid, codons }) => (
          <li
            key={aminoAcid}
            className="flex break-inside-avoid items-baseline justify-between gap-4 border-b border-line py-2.5"
          >
            <span className="font-medium">
              {aminoAcid === "*" ? "Stop signal" : AMINO_ACIDS[aminoAcid].name}
            </span>
            <span className="flex flex-wrap justify-end gap-x-2.5 font-mono text-sm text-ink-soft">
              {codons.map((codon) => (
                <span key={codon}>{codon}</span>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <figcaption className="mt-6 max-w-2xl text-ink-soft">
        The genetic code: 64 groups of three letters for 20 amino acids and a stop signal. Almost
        every amino acid has more than one group.
      </figcaption>
    </figure>
  );
}
