"""Reads HGVS names of DNA changes, such as c.1624G>T, c.1521_1523delCTT and c.489+3A>G."""

import re
from dataclasses import dataclass, replace
from enum import StrEnum

from app.science.transcript import Location, TranscriptModel

_POINT = r"[-*]?[1-9]\d{0,6}(?:[+-][1-9]\d{0,6})?"
_NAME = re.compile(
    rf"(?P<prefix>c\.)?(?P<first>{_POINT})(?:_(?P<last>{_POINT}))?"
    r"(?:(?P<old>[ACGT]+)>(?P<new>[ACGT]+)"
    r"|del(?P<removed>[ACGT]*|\d+)(?:ins(?P<replacement>[ACGT]+))?"
    r"|dup(?P<repeated>[ACGT]*|\d+)"
    r"|ins(?P<inserted>[ACGT]+)"
    r"|(?P<turned>inv)"
    r"|(?P<unit>[ACGT]*)\[(?P<count>\d+)\])",
    re.IGNORECASE,
)
_ARROW = re.compile("->|→")


class DnaChangeKind(StrEnum):
    SUBSTITUTION = ">"
    DELETION = "del"
    DUPLICATION = "dup"
    INSERTION = "ins"
    REPLACEMENT = "delins"
    # The letters are cut out and put back the other way round.
    INVERSION = "inv"
    # A short unit that is repeated more or less often: c.52CAG[23].
    REPEAT = "repeat"


@dataclass(frozen=True, slots=True)
class Point:
    """A numbered letter: 20 in the coding sequence, -31 before it, *6 after it, 489+3 beyond it."""

    # Empty inside the coding sequence, or else "-" or "*".
    side: str
    number: int
    intron: int = 0

    def __str__(self) -> str:
        return f"{self.side}{self.number}" + (f"{self.intron:+d}" if self.intron else "")

    @property
    def is_coding(self) -> bool:
        return not self.side and not self.intron

    def locate(self, transcript: TranscriptModel) -> Location | None:
        """Empty when the coding sequence is shorter than this."""
        if transcript.coding_bases is None:
            return None
        first, last = transcript.coding_bases
        base = {"": first - 1 + self.number, "-": first - self.number, "*": last + self.number}
        if not self.side and base[""] > last:
            return None
        return Location(base[self.side], self.intron)


@dataclass(frozen=True, slots=True)
class DnaName:
    first: Point
    last: Point
    kind: DnaChangeKind
    # The old letters if the name gives them. They are optional in delCTT and dupC.
    old: str = ""
    new: str = ""
    # Some papers leave out "c.", and may count from another letter as well.
    has_prefix: bool = True

    def __str__(self) -> str:
        """The current way to write it, which leaves out letters that follow from the position."""
        place = str(self.first) if self.first == self.last else f"{self.first}_{self.last}"
        match self.kind:
            case DnaChangeKind.SUBSTITUTION:
                return f"c.{place}{self.old}>{self.new}"
            case DnaChangeKind.REPEAT:
                return f"c.{place}{self.new}"
            case _:
                return f"c.{place}{self.kind}{self.new}"

    @property
    def is_coding(self) -> bool:
        return self.first.is_coding and self.last.is_coding


def read_dna_name(text: str) -> DnaName | None:
    match = _NAME.fullmatch(_ARROW.sub(">", "".join(text.split())))
    if not match:
        return None
    letters = {name: (match[name] or "").upper() for name in match.groupdict()}
    first = _read_point(match["first"])
    last = _read_point(match["last"]) if match["last"] else first

    if letters["new"]:
        old, new = letters["old"], letters["new"]
        if old == new:
            return None
        kind = DnaChangeKind.SUBSTITUTION
        if len(old) > 1 or len(new) > 1:
            kind = DnaChangeKind.REPLACEMENT  # 76AC>TT is an older way to write 76_77delinsTT.
            if first == last and first.is_coding:
                last = replace(first, number=first.number + len(old) - 1)
    elif letters["inserted"]:
        kind, old, new = DnaChangeKind.INSERTION, "", letters["inserted"]
    elif letters["turned"]:
        kind, old, new = DnaChangeKind.INVERSION, "", ""
    elif letters["count"]:
        kind, old, new = DnaChangeKind.REPEAT, "", f"{letters['unit']}[{letters['count']}]"
    elif match["repeated"] is not None:
        kind, old, new = DnaChangeKind.DUPLICATION, letters["repeated"], ""
    else:
        new = letters["replacement"]
        kind = DnaChangeKind.REPLACEMENT if new else DnaChangeKind.DELETION
        old = letters["removed"]
    return DnaName(first, last, kind, "" if old.isdigit() else old, new, bool(match["prefix"]))


def _read_point(text: str) -> Point:
    match = re.fullmatch(r"([-*]?)(\d+)([+-]\d+)?", text)
    if match is None:
        raise ValueError(f"{text!r} is not a position.")
    return Point(match[1], int(match[2]), int(match[3] or 0))
