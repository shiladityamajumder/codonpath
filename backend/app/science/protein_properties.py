"""Properties calculated from a protein's sequence.

They describe the whole chain as it is first made. Real proteins are often cut or modified later.
"""

from dataclasses import dataclass

from Bio.SeqUtils.ProtParam import ProteinAnalysis

from app.science.amino_acids import AMINO_ACIDS


@dataclass(frozen=True, slots=True)
class ProteinProperties:
    # The pH at which the protein has no net charge.
    isoelectric_point: float
    # Average Kyte-Doolittle value (GRAVY). Positive means that it avoids water overall.
    average_hydropathy: float
    composition: dict[str, int]


def calculate_properties(sequence: str) -> ProteinProperties | None:
    """Empty for the few proteins with unusual residues, which the methods don't cover."""
    if not sequence or set(sequence) - AMINO_ACIDS.keys():
        return None
    analysis = ProteinAnalysis(sequence)
    return ProteinProperties(
        isoelectric_point=round(analysis.isoelectric_point(), 2),
        average_hydropathy=round(analysis.gravy(), 3),
        composition={code: sequence.count(code) for code in AMINO_ACIDS},
    )
