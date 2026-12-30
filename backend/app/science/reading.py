"""How the letters of a gene are read around a change, before and after it."""

from dataclasses import dataclass

from app.science.consequence import CodingEdit, Effect
from app.science.genetic_code import STOP
from app.science.transcript import TranscriptModel

_CODONS_AROUND = 3
_MOST_CODONS = 15


@dataclass(frozen=True, slots=True)
class Codon:
    letters: str
    # One-letter code, with * for stop.
    amino_acid: str


@dataclass(frozen=True, slots=True)
class Reading:
    """A few codons around the change. Both lists start at codon number `first_codon`."""

    first_codon: int
    before: list[Codon]
    after: list[Codon]
    # Number of amino acids. `length_after` is empty when the new end cannot be known: the start is
    # lost, or no new stop comes before the end of the letters we have.
    length_before: int
    length_after: int | None


def compare_reading(transcript: TranscriptModel, effect: Effect) -> Reading | None:
    """Empty when the change is not completely inside the coding letters."""
    coding, protein = transcript.coding_sequence, transcript.protein
    edit, change = effect.coding_edit, effect.protein_change
    if coding is None or protein is None or edit is None or change is None:
        return None
    first = max(edit.start // 3 - _CODONS_AROUND, 0)
    last = max(edit.start, edit.end - 1) // 3 + _CODONS_AROUND
    last_after = max(edit.start, edit.start + len(edit.inserted) - 1) // 3 + _CODONS_AROUND
    new_protein = change.apply_to(protein)
    stop = new_protein.find(STOP)
    loses_start = change.start == 0 and not change.changes_nothing
    return Reading(
        first_codon=first + 1,
        before=_codons(coding, protein, first, last),
        after=_codons(_apply(coding, edit), new_protein, first, last_after),
        length_before=len(protein) - 1,
        length_after=None if stop < 0 or loses_start else stop,
    )


def _apply(coding: str, edit: CodingEdit) -> str:
    return coding[: edit.start] + edit.inserted + coding[edit.end :]


def _codons(coding: str, protein: str, first: int, last: int) -> list[Codon]:
    """Stops at the stop codon: what follows is not read."""
    last = min(last, first + _MOST_CODONS - 1, len(protein) - 1)
    return [
        Codon(coding[index * 3 : index * 3 + 3], protein[index]) for index in range(first, last + 1)
    ]
