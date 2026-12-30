"""Describes how a protein changes, and checks our answer against a published name."""

import re
from dataclasses import dataclass

from app.science.amino_acids import find_amino_acid
from app.science.genetic_code import SELENOCYSTEINE, STOP, residue_name


@dataclass(frozen=True, slots=True)
class ProteinChange:
    """`removed` residues starting at `start` (counted from 0) are replaced by `inserted`.

    After a frameshift everything that follows is different, so `inserted` then holds the new
    residues up to the new stop.
    """

    start: int
    removed: int
    inserted: str
    is_frameshift: bool = False

    @property
    def changes_nothing(self) -> bool:
        return not self.removed and not self.inserted

    def apply_to(self, protein: str) -> str:
        """The protein that is made after the change, up to its first stop."""
        rest = "" if self.is_frameshift else protein[self.start + self.removed :]
        return _until_stop(protein[: self.start] + self.inserted + rest)


def _until_stop(protein: str) -> str:
    end = protein.find(STOP)
    return protein if end < 0 else protein[: end + 1]


def compare(protein: str, start: int, new: str, removed: int) -> ProteinChange:
    """The smallest change that explains the difference, placed as late as possible.

    "As late as possible" is the HGVS rule for repeats: losing one of three equal letters in a row
    is always described as losing the third.
    """
    old = protein[start : start + removed]
    while old and new and old[0] == new[0]:
        old, new, start = old[1:], new[1:], start + 1
    if STOP in new:
        # Nothing after a stop is made.
        return ProteinChange(start, len(old), _until_stop(new))
    while old and new and old[-1] == new[-1]:
        old, new = old[:-1], new[:-1]
    if bool(old) != bool(new):
        moving = old or new
        after = start + len(old)
        while after < len(protein) and moving[0] == protein[after]:
            moving = moving[1:] + moving[0]
            start, after = start + 1, after + 1
        new = moving if new else ""
    return ProteinChange(start, len(old), new)


def describe(protein: str, change: ProteinChange) -> str | None:
    """HGVS protein name, for example p.Glu7Val or p.Phe508del."""
    start, inserted = change.start, change.inserted
    if change.changes_nothing or start >= len(protein):
        return None
    first = _residue(protein, start)
    if inserted.startswith(STOP):
        return f"p.{first}{'=' if protein[start] == STOP else 'Ter'}"
    if change.is_frameshift:
        return f"p.{first}fs"
    names = "".join(residue_name(code) for code in inserted)
    if not change.removed:
        copied_from = start - len(inserted)
        if copied_from >= 0 and protein[copied_from:start] == inserted:
            return f"p.{_span(protein, copied_from, start - 1)}dup"
        return f"p.{_span(protein, start - 1, start)}ins{names}" if start else None
    if change.removed == 1 and len(inserted) == 1:
        return f"p.{first}{names}"
    span = _span(protein, start, start + change.removed - 1)
    return f"p.{span}delins{names}" if inserted else f"p.{span}del"


def _residue(protein: str, index: int) -> str:
    return f"{residue_name(protein[index])}{index + 1}"


def _span(protein: str, first: int, last: int) -> str:
    start = _residue(protein, first)
    return start if first == last else f"{start}_{_residue(protein, last)}"


_NAME = re.compile(
    r"p\.\(?(?P<first>[A-Z][a-z]{2})(?P<start>\d+)(?:_(?P<last>[A-Z][a-z]{2})(?P<end>\d+))?"
    r"(?P<action>=|delins|del|dup|ins)?(?P<new>(?:[A-Z][a-z]{2})*)(?P<shift>fs)?(?:Ter\d+)?"
    r"(?:ext.*)?\)?"
)


# Repeats: p.163GSS[2] means that from residue 163 on, GSS now stands there twice.
_REPEAT_NAME = re.compile(r"p\.\(?(?P<start>\d+)(?P<unit>[A-Z]+)\[(?P<count>\d+)\]\)?")


def agrees_with(protein: str, change: ProteinChange, published: str) -> bool | None:
    """Does a published name describe the same resulting protein as our calculation?

    We compare the proteins, not the text, because one result can have several names:
    p.Thr25_Gly26insTer and p.Gly26Ter both mean a protein of 25 amino acids. Returns None for
    names we cannot read, such as those with unknown residues.
    """
    if repeat := _REPEAT_NAME.fullmatch(published):
        return _read_repeat(protein, repeat).apply_to(protein) == change.apply_to(protein)
    match = _NAME.fullmatch(published)
    if not match:
        return None
    start = int(match["start"]) - 1
    end = int(match["end"]) if match["end"] else start + 1
    new = _codes(match["new"])
    if new is None:
        return None
    if end > len(protein) or not _names_match(protein, match, start, end):
        return False
    if match["shift"]:
        return change.is_frameshift and change.start == start

    match match["action"]:
        case "=":
            theirs = ProteinChange(start, 0, "")
        case "del":
            theirs = ProteinChange(start, end - start, "")
        case "dup":
            theirs = ProteinChange(end, 0, protein[start:end])
        case "ins":
            theirs = ProteinChange(start + 1, 0, new)
        case _:
            theirs = ProteinChange(start, end - start, new)
    return theirs.apply_to(protein) == change.apply_to(protein)


def _read_repeat(protein: str, match: re.Match[str]) -> ProteinChange:
    start, unit = int(match["start"]) - 1, match["unit"]
    end = start
    while protein.startswith(unit, end):
        end += len(unit)
    return ProteinChange(start, end - start, unit * int(match["count"]))


def _names_match(protein: str, match: re.Match[str], start: int, end: int) -> bool:
    if residue_name(protein[start]) != match["first"]:
        return False
    return match["last"] is None or residue_name(protein[end - 1]) == match["last"]


def _codes(names: str) -> str | None:
    codes = []
    for index in range(0, len(names), 3):
        name = names[index : index + 3]
        if name == "Ter":
            codes.append(STOP)
        elif name == "Sec":
            codes.append(SELENOCYSTEINE)
        elif amino_acid := find_amino_acid(name):
            codes.append(amino_acid.code)
        else:
            return None
    return "".join(codes)
