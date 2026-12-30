"""Reading DNA: the other strand, codons and the amino acids they stand for."""

from Bio.Data.CodonTable import standard_dna_table

from app.science.amino_acids import to_three_letter

STOP = "*"
# TGA normally means stop. In about 25 human proteins one of them is read as selenocysteine.
SELENOCYSTEINE = "U"

_COMPLEMENT = str.maketrans("ACGT", "TGCA")
_CODONS = {
    **standard_dna_table.forward_table,
    **dict.fromkeys(standard_dna_table.stop_codons, STOP),
}


def reverse_complement(sequence: str) -> str:
    """The same DNA read on the opposite strand."""
    return sequence.translate(_COMPLEMENT)[::-1]


def translate(sequence: str) -> str:
    """Amino acids for every complete codon, with `*` for stop. Leftover letters are ignored."""
    end = len(sequence) - len(sequence) % 3
    return "".join(_CODONS[sequence[i : i + 3]] for i in range(0, end, 3))


def translate_coding_sequence(sequence: str) -> str:
    """The protein a complete coding sequence makes, ending with `*`.

    Protein production starts with methionine, even at the few genes whose first codon is not ATG.
    """
    protein = translate(sequence)
    body, last = protein[1:-1], protein[-1:]
    return "M" + body.replace(STOP, SELENOCYSTEINE) + last


def residue_name(code: str) -> str:
    """Three-letter name as used in HGVS, for example Glu, Ter or Sec."""
    if code == SELENOCYSTEINE:
        return "Sec"
    name = to_three_letter(code)
    if name is None:
        raise ValueError(f"{code!r} is not an amino acid.")
    return name
