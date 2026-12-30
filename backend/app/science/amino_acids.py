"""Amino-acid chemistry.

These values describe a substitution. They do not show whether it is harmful, so nothing here
may use words such as "damaging" or "pathogenic".
"""

from dataclasses import dataclass
from enum import StrEnum

from Bio.Data.IUPACData import protein_weights
from Bio.SeqUtils.ProtParamData import kd


class Charge(StrEnum):
    """Charge of the side chain at physiological pH (about 7.4)."""

    NEGATIVE = "negative"
    POSITIVE = "positive"
    MOSTLY_NEUTRAL = "mostly_neutral"  # Histidine: only a small share is charged.
    NEUTRAL = "neutral"


@dataclass(frozen=True, slots=True)
class AminoAcid:
    code: str
    three_letter: str
    name: str
    side_chain: str
    charge: Charge
    is_polar: bool

    @property
    def hydropathy(self) -> float:
        """Kyte-Doolittle scale: positive values avoid water, negative values attract it."""
        return float(kd[self.code])

    @property
    def mass_da(self) -> float:
        """Average mass of the free amino acid, in daltons."""
        return float(protein_weights[self.code])


@dataclass(frozen=True, slots=True)
class Substitution:
    before: AminoAcid
    after: AminoAcid

    @property
    def charge_changed(self) -> bool:
        return self.before.charge != self.after.charge

    @property
    def polarity_changed(self) -> bool:
        return self.before.is_polar != self.after.is_polar

    @property
    def hydropathy_change(self) -> float:
        return round(self.after.hydropathy - self.before.hydropathy, 1)

    @property
    def mass_change_da(self) -> float:
        return round(self.after.mass_da - self.before.mass_da, 2)


_NEUTRAL = Charge.NEUTRAL
AMINO_ACIDS = {
    amino_acid.code: amino_acid
    for amino_acid in (
        AminoAcid("A", "Ala", "Alanine", "aliphatic", _NEUTRAL, is_polar=False),
        AminoAcid("R", "Arg", "Arginine", "basic", Charge.POSITIVE, is_polar=True),
        AminoAcid("N", "Asn", "Asparagine", "amide", _NEUTRAL, is_polar=True),
        AminoAcid("D", "Asp", "Aspartate", "acidic", Charge.NEGATIVE, is_polar=True),
        AminoAcid("C", "Cys", "Cysteine", "thiol", _NEUTRAL, is_polar=True),
        AminoAcid("Q", "Gln", "Glutamine", "amide", _NEUTRAL, is_polar=True),
        AminoAcid("E", "Glu", "Glutamate", "acidic", Charge.NEGATIVE, is_polar=True),
        AminoAcid("G", "Gly", "Glycine", "hydrogen only", _NEUTRAL, is_polar=False),
        AminoAcid("H", "His", "Histidine", "imidazole", Charge.MOSTLY_NEUTRAL, is_polar=True),
        AminoAcid("I", "Ile", "Isoleucine", "aliphatic", _NEUTRAL, is_polar=False),
        AminoAcid("L", "Leu", "Leucine", "aliphatic", _NEUTRAL, is_polar=False),
        AminoAcid("K", "Lys", "Lysine", "basic", Charge.POSITIVE, is_polar=True),
        AminoAcid("M", "Met", "Methionine", "thioether", _NEUTRAL, is_polar=False),
        AminoAcid("F", "Phe", "Phenylalanine", "aromatic", _NEUTRAL, is_polar=False),
        AminoAcid("P", "Pro", "Proline", "cyclic", _NEUTRAL, is_polar=False),
        AminoAcid("S", "Ser", "Serine", "hydroxyl", _NEUTRAL, is_polar=True),
        AminoAcid("T", "Thr", "Threonine", "hydroxyl", _NEUTRAL, is_polar=True),
        AminoAcid("W", "Trp", "Tryptophan", "aromatic", _NEUTRAL, is_polar=False),
        AminoAcid("Y", "Tyr", "Tyrosine", "aromatic", _NEUTRAL, is_polar=True),
        AminoAcid("V", "Val", "Valine", "aliphatic", _NEUTRAL, is_polar=False),
    )
}
_BY_THREE_LETTER = {a.three_letter.upper(): a for a in AMINO_ACIDS.values()}


def find_amino_acid(code: str) -> AminoAcid | None:
    """Look up an amino acid by its one-letter or three-letter code."""
    key = code.upper()
    return AMINO_ACIDS.get(key) or _BY_THREE_LETTER.get(key)


def to_three_letter(code: str) -> str | None:
    """Convert to the three-letter form used in HGVS names. `*` and `Ter` mean a stop codon."""
    if code == "*" or code.upper() == "TER":
        return "Ter"
    amino_acid = find_amino_acid(code)
    return amino_acid.three_letter if amino_acid else None
