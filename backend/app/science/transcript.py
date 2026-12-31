"""Turns a chromosome position into a position in a gene's transcript.

Inside this module a "reading position" is the chromosome position with its sign flipped for genes
on the reverse strand. It always increases in reading direction, so the rest of the code does not
need to care which strand a gene is on.
"""

from bisect import bisect_right
from dataclasses import dataclass
from functools import cached_property

from app.science.genetic_code import translate_coding_sequence


@dataclass(frozen=True, slots=True)
class Location:
    """A place in a transcript.

    `base` counts exon letters from 0. It is negative before the transcript starts. `intron` is the
    distance into the intron: +4 is four letters after the exon that contains `base`, -1 is the last
    letter before it, and 0 means inside an exon.
    """

    base: int
    intron: int = 0


@dataclass(frozen=True)
class TranscriptModel:
    """One reference transcript. Exons are in reading order as (lowest, highest) positions."""

    name: str
    chromosome: str
    strand: int
    exons: tuple[tuple[int, int], ...]
    coding_start: int | None = None
    coding_end: int | None = None
    coding_sequence: str | None = None

    @cached_property
    def exon_starts(self) -> list[int]:
        """Reading position where each exon begins."""
        return [low if self.strand == 1 else -high for low, high in self.exons]

    @cached_property
    def exon_ends(self) -> list[int]:
        """Reading position where each exon ends."""
        return [high if self.strand == 1 else -low for low, high in self.exons]

    @cached_property
    def exon_bases(self) -> list[int]:
        """How many exon letters come before each exon, followed by the total."""
        bases = [0]
        for low, high in self.exons:
            bases.append(bases[-1] + high - low + 1)
        return bases

    @cached_property
    def coding_bases(self) -> tuple[int, int] | None:
        """First and last exon letter of the coding sequence, counted from 0."""
        if self.coding_start is None or self.coding_end is None:
            return None
        ends = sorted(self.locate(p).base for p in (self.coding_start, self.coding_end))
        return ends[0], ends[1]

    @cached_property
    def protein(self) -> str | None:
        """The protein made by this transcript, ending with `*`.

        Empty when the coding sequence is not one continuous stretch of the transcript. A few genes
        shift the reading frame on purpose, and the simple rules used here would be wrong for them.
        """
        if self.coding_bases is None or self.coding_sequence is None:
            return None
        first, last = self.coding_bases
        length = last - first + 1
        if length != len(self.coding_sequence) or length % 3:
            return None
        return translate_coding_sequence(self.coding_sequence)

    def reading_position(self, position: int) -> int:
        return position * self.strand

    def locate(self, position: int) -> Location:
        return self.locate_reading(self.reading_position(position))

    def exon_index(self, reading: int) -> int:
        """Index of the last exon that begins at or before this place, or -1."""
        return bisect_right(self.exon_starts, reading) - 1

    def locate_reading(self, reading: int) -> Location:
        index = self.exon_index(reading)
        if index < 0:
            return Location(reading - self.exon_starts[0])
        base = self.exon_bases[index] + reading - self.exon_starts[index]
        after_exon = reading - self.exon_ends[index]
        if after_exon <= 0 or index == len(self.exons) - 1:
            return Location(base)
        before_next = self.exon_starts[index + 1] - reading
        next_base = self.exon_bases[index + 1]
        # In the exact middle of an intron, HGVS counts from the exon before it.
        if after_exon <= before_next:
            return Location(next_base - 1, after_exon)
        return Location(next_base, -before_next)

    def find_reading(self, location: Location) -> int | None:
        """The opposite of `locate_reading`. Empty when no intron begins or ends at this letter."""
        base, intron = location.base, location.intron
        index = min(max(bisect_right(self.exon_bases, base) - 1, 0), len(self.exons) - 1)
        reading = self.exon_starts[index] + base - self.exon_bases[index]
        if intron == 0:
            return reading
        # The intron after this exon, or the one before it.
        before = index if intron > 0 else index - 1
        if not 0 <= before < len(self.exons) - 1:
            return None
        edge = self.exon_ends[index] if intron > 0 else self.exon_starts[index]
        length = self.exon_starts[before + 1] - self.exon_ends[before] - 1
        return reading + intron if reading == edge and abs(intron) <= length else None

    def exon_end_after(self, base: int) -> int:
        """Last letter of the exon that contains `base`."""
        return self.exon_bases[bisect_right(self.exon_bases, base)] - 1

    def label(self, location: Location) -> str:
        """The position as HGVS writes it: 20, -31, *116, 700+4 or 734-1."""
        base = location.base
        if self.coding_bases is None:
            text = str(base + 1 if base >= 0 else base)
        else:
            first, last = self.coding_bases
            if base < first:
                text = str(base - first)
            elif base > last:
                text = f"*{base - last}"
            else:
                text = str(base - first + 1)
        return f"{text}{location.intron:+d}" if location.intron else text
