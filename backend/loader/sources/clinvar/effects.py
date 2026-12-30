"""Combines our own calculation with the name ClinVar published."""

import re
from collections import Counter, defaultdict
from collections.abc import Iterable, Iterator
from dataclasses import dataclass, replace

from app.science.consequence import Consequence, Effect, find_effect
from app.science.protein_change import agrees_with
from app.science.transcript import TranscriptModel
from loader.sources.clinvar.records import PublishedName

_BIN_SIZE = 100_000


@dataclass(frozen=True, slots=True)
class Finding:
    """One row of variant_consequence."""

    transcript: str
    effect: Effect
    consequence: Consequence
    agrees: bool | None


class TranscriptIndex:
    """Finds the transcripts of one chromosome that cover a position."""

    def __init__(self, transcripts: Iterable[TranscriptModel]) -> None:
        self._bins: defaultdict[int, list[TranscriptModel]] = defaultdict(list)
        self._by_accession: dict[str, TranscriptModel] = {}
        for transcript in transcripts:
            low, high = _span(transcript)
            self._by_accession[_without_version(transcript.name)] = transcript
            for number in range(low // _BIN_SIZE, high // _BIN_SIZE + 1):
                self._bins[number].append(transcript)

    def find(self, first: int, last: int, name: PublishedName | None) -> list[TranscriptModel]:
        """Transcripts that overlap the change, and the one ClinVar names even if it doesn't.

        ClinVar places some changes just outside a gene, such as those in the TERT promoter.
        """
        found = {
            transcript.name: transcript
            for number in range(first // _BIN_SIZE, last // _BIN_SIZE + 1)
            for transcript in self._bins.get(number, ())
            if _overlaps(transcript, first, last)
        }
        if name and (named := self._by_accession.get(_without_version(name.transcript))):
            found[named.name] = named
        return list(found.values())


def find_effects(
    transcripts: Iterable[TranscriptModel],
    position: int,
    ref: str,
    alt: str,
    name: PublishedName | None,
    clinvar_term: Consequence | None,
    counts: Counter[str],
) -> Iterator[Finding]:
    """What the change does to each transcript. `counts` collects how often we agree."""
    for transcript in transcripts:
        calculated = find_effect(transcript, position, ref, alt)
        effect, consequence, agrees = calculated, calculated.consequence, None
        if name and _without_version(name.transcript) == _without_version(transcript.name):
            effect, agrees = _compare(transcript, calculated, name, counts)
            consequence = (
                effect.consequence
                or _published_consequence(transcript, name, clinvar_term)
                or calculated.consequence
            )
        if consequence is None:
            counts["consequence unknown"] += 1
            continue
        yield Finding(transcript.name, effect, consequence, agrees)


def _published_consequence(
    transcript: TranscriptModel, name: PublishedName, clinvar_term: Consequence | None
) -> Consequence | None:
    """What ClinVar says about a change that we cannot calculate ourselves."""
    if name.coding.startswith("c.*") and not name.is_in_intron:
        return Consequence.THREE_PRIME_UTR
    if clinvar_term is Consequence.NON_CODING_TRANSCRIPT and transcript.coding_bases:
        return None  # ClinVar lists the terms of all transcripts, and this one is not ours.
    return clinvar_term


def _compare(
    transcript: TranscriptModel, ours: Effect, name: PublishedName, counts: Counter[str]
) -> tuple[Effect, bool | None]:
    same_version = name.transcript == transcript.name
    agrees = None
    if ours.protein_change and transcript.protein and name.protein:
        agrees = agrees_with(transcript.protein, ours.protein_change, name.protein)
    if not same_version:
        # Positions may have moved between versions, so a difference is not an error.
        counts["older transcript version"] += 1
        return ours, agrees or None

    if ours.reference_matches is False:
        counts["reference letter differs"] += 1
        agrees = False
    if ours.hgvs_c and ">" in name.coding:
        counts["DNA name same" if ours.hgvs_c == name.coding else "DNA name different"] += 1
    if agrees is not None:
        counts["protein change same" if agrees else "protein change different"] += 1

    if ours.protein_change and name.is_in_intron:
        # In repeated letters the same change can sit in the exon or in the intron. ClinVar can
        # see the letters of the intron and we cannot, so its answer is the better one.
        counts["placed in an intron by ClinVar"] += 1
        return Effect(None, hgvs_c=name.coding), None
    if agrees is False or (name.protein and not ours.protein_change):
        return (
            Effect(
                ours.consequence,
                hgvs_c=name.coding,
                hgvs_p=name.protein,
                protein_position=_first_number(name.protein),
            ),
            agrees,
        )
    return replace(ours, hgvs_c=name.coding, hgvs_p=name.protein or ours.hgvs_p), agrees


def _first_number(protein_name: str | None) -> int | None:
    match = re.search(r"\d+", protein_name or "")
    return int(match[0]) if match else None


def _without_version(accession: str) -> str:
    return accession.split(".", 1)[0]


def _span(transcript: TranscriptModel) -> tuple[int, int]:
    first, last = transcript.exons[0], transcript.exons[-1]
    return min(first[0], last[0]), max(first[1], last[1])


def _overlaps(transcript: TranscriptModel, first: int, last: int) -> bool:
    low, high = _span(transcript)
    return low <= last and first <= high
