"""Works out what a DNA change does to one transcript.

This is our own calculation. The loader compares it with what ClinVar says, so that a mistake on
either side is found before a user sees it.
"""

from dataclasses import dataclass, replace
from enum import StrEnum

from app.science.genetic_code import STOP, residue_name, reverse_complement, translate
from app.science.protein_change import ProteinChange, compare, describe
from app.science.transcript import Location, TranscriptModel


class Consequence(StrEnum):
    """Sequence Ontology terms, spelled as Ensembl spells them."""

    MISSENSE = "missense_variant"
    SYNONYMOUS = "synonymous_variant"
    STOP_GAINED = "stop_gained"
    STOP_LOST = "stop_lost"
    START_LOST = "start_lost"
    FRAMESHIFT = "frameshift_variant"
    INFRAME_DELETION = "inframe_deletion"
    INFRAME_INSERTION = "inframe_insertion"
    INFRAME_INDEL = "inframe_indel"
    SPLICE_DONOR = "splice_donor_variant"
    SPLICE_ACCEPTOR = "splice_acceptor_variant"
    INTRON = "intron_variant"
    FIVE_PRIME_UTR = "5_prime_UTR_variant"
    THREE_PRIME_UTR = "3_prime_UTR_variant"
    NON_CODING_TRANSCRIPT = "non_coding_transcript_variant"
    UPSTREAM = "upstream_gene_variant"
    DOWNSTREAM = "downstream_gene_variant"


@dataclass(frozen=True, slots=True)
class CodingEdit:
    """Letters `start` up to, but not including, `end` of the coding sequence become `inserted`."""

    start: int
    end: int
    inserted: str


@dataclass(frozen=True, slots=True)
class Effect:
    # Empty when we cannot tell, for example in genes that shift the reading frame on purpose.
    consequence: Consequence | None
    hgvs_c: str | None = None
    hgvs_p: str | None = None
    ref_codon: str | None = None
    alt_codon: str | None = None
    ref_amino_acid: str | None = None
    alt_amino_acid: str | None = None
    protein_position: int | None = None
    protein_change: ProteinChange | None = None
    coding_edit: CodingEdit | None = None
    # False when the letter we were told to replace is not the letter in the transcript.
    reference_matches: bool | None = None


@dataclass(frozen=True, slots=True)
class _Edit:
    """The change in reading direction, without the letters that stay the same.

    `first` and `last` are the reading positions of the removed letters. When nothing is removed,
    the new letters go between `last` and `first`.
    """

    first: int
    last: int
    removed: str
    inserted: str


def find_effect(transcript: TranscriptModel, position: int, ref: str, alt: str) -> Effect:
    """Describe the change of `ref` to `alt` at a chromosome position, written as in a VCF file."""
    edit = _move_into_exon(transcript, _read_edit(transcript, position, ref, alt))
    start, end = transcript.locate_reading(edit.first), transcript.locate_reading(edit.last)
    if not edit.removed:
        # Between an exon and an intron, new letters belong to the exon: the splice site survives.
        if start.intron and not end.intron:
            start = Location(end.base + 1)
        elif end.intron and not start.intron:
            end = Location(start.base - 1)
    if transcript.coding_bases and _is_inside_coding(transcript, edit, start, end):
        return _coding_effect(transcript, edit, transcript.coding_bases[0], start.base, end.base)
    return Effect(
        _place(transcript, edit, start, end), hgvs_c=_simple_name(transcript, edit, start, end)
    )


def _read_edit(transcript: TranscriptModel, position: int, ref: str, alt: str) -> _Edit:
    while ref and alt and ref[0] == alt[0]:
        ref, alt, position = ref[1:], alt[1:], position + 1
    while ref and alt and ref[-1] == alt[-1]:
        ref, alt = ref[:-1], alt[:-1]
    low, high = position, position + len(ref) - 1
    if transcript.strand == 1:
        return _Edit(low, high, ref, alt)
    return _Edit(-high, -low, reverse_complement(ref), reverse_complement(alt))


def _move_into_exon(transcript: TranscriptModel, edit: _Edit) -> _Edit:
    """Place a change in repeated letters as late as possible, which is the HGVS rule.

    A VCF file places it as early as possible. When an intron ends in G and the exon starts with G,
    losing one G looks like a broken splice site in the VCF file, but the splice site is intact.
    """
    if bool(edit.removed) == bool(edit.inserted) or transcript.coding_bases is None:
        return edit
    coding, offset = transcript.coding_sequence or "", transcript.coding_bases[0]
    while transcript.locate_reading(edit.last if edit.removed else edit.first - 1).intron < 0:
        after = transcript.locate_reading(edit.last + 1)
        index = after.base - offset
        moving = edit.removed or edit.inserted
        if after.intron or not 0 <= index < len(coding) or coding[index] != moving[0]:
            break
        moving = moving[1:] + moving[0]
        edit = _Edit(
            edit.first + 1,
            edit.last + 1,
            moving if edit.removed else "",
            moving if edit.inserted else "",
        )
    return edit


def _is_inside_coding(
    transcript: TranscriptModel, edit: _Edit, start: Location, end: Location
) -> bool:
    """True when the whole change lies in coding letters, without an intron in between."""
    if start.intron or end.intron or transcript.coding_bases is None:
        return False
    first, last = transcript.coding_bases
    low, high = min(start.base, end.base), max(start.base, end.base)
    if low < first or high > last:
        return False
    return not edit.removed or high - low + 1 == len(edit.removed)


def _place(transcript: TranscriptModel, edit: _Edit, start: Location, end: Location) -> Consequence:
    """The consequence of a change that is not completely inside the coding sequence."""
    if end.base < 0:
        return Consequence.UPSTREAM
    if start.base >= transcript.exon_bases[-1]:
        return Consequence.DOWNSTREAM
    if splice := _splice_site(transcript, edit):
        return splice
    if start.intron and end.intron:
        return Consequence.INTRON
    if transcript.coding_bases is None:
        return Consequence.NON_CODING_TRANSCRIPT
    first, last = transcript.coding_bases
    if end.base < first:
        return Consequence.FIVE_PRIME_UTR
    if start.base > last:
        return Consequence.THREE_PRIME_UTR
    return Consequence.START_LOST if start.base < first else Consequence.STOP_LOST


def _splice_site(transcript: TranscriptModel, edit: _Edit) -> Consequence | None:
    """Does the change touch the first two (donor) or last two (acceptor) letters of an intron?"""
    first_exon = max(transcript.exon_index(edit.first), 0)
    last_exon = min(transcript.exon_index(edit.last), len(transcript.exons) - 2)
    for index in range(first_exon, last_exon + 1):
        intron_start = transcript.exon_ends[index] + 1
        intron_end = transcript.exon_starts[index + 1] - 1
        if _touches(edit, intron_start):
            return Consequence.SPLICE_DONOR
        if _touches(edit, intron_end - 1):
            return Consequence.SPLICE_ACCEPTOR
    return None


def _touches(edit: _Edit, site: int) -> bool:
    """Is one of the two letters at `site` removed, or are new letters put between them?"""
    if edit.removed:
        return edit.first <= site + 1 and edit.last >= site
    return edit.first == site + 1


def _simple_name(
    transcript: TranscriptModel, edit: _Edit, start: Location, end: Location
) -> str | None:
    """HGVS name for a replaced letter outside the coding sequence.

    Insertions and deletions are left out: HGVS moves them along repeated letters, and we do not
    store the letters of introns.
    """
    if len(edit.removed) != 1 or len(edit.inserted) != 1 or start != end:
        return None
    prefix = "c" if transcript.coding_bases else "n"
    return f"{prefix}.{transcript.label(start)}{edit.removed}>{edit.inserted}"


def _coding_effect(
    transcript: TranscriptModel, edit: _Edit, offset: int, start_base: int, end_base: int
) -> Effect:
    coding, protein = transcript.coding_sequence, transcript.protein
    if coding is None or protein is None:
        frame_kept = (len(edit.inserted) - len(edit.removed)) % 3 == 0
        return Effect(None if frame_kept else Consequence.FRAMESHIFT)
    # From here on, positions count from the first letter of the coding sequence.
    start, end = start_base - offset, end_base - offset + 1
    if coding[start:end] != edit.removed:
        return Effect(None, reference_matches=False)

    change = _protein_change(coding, protein, start, end, edit.inserted)
    if change is None:
        return Effect(None, reference_matches=True)
    codon, last_codon = start // 3, max(start, end - 1) // 3
    effect = Effect(
        consequence=_coding_consequence(protein, change, edit),
        hgvs_c=_coding_name(transcript, coding, offset, start, end, edit),
        hgvs_p=_protein_name(protein, change, codon, last_codon),
        protein_position=(codon if change.changes_nothing else change.start) + 1,
        protein_change=change,
        coding_edit=CodingEdit(start, end, edit.inserted),
        reference_matches=True,
    )
    if codon != last_codon or len(edit.removed) != len(edit.inserted):
        return effect
    codon_start, codon_end = codon * 3, codon * 3 + 3
    return replace(
        effect,
        ref_codon=coding[codon_start:codon_end],
        alt_codon=coding[codon_start:start] + edit.inserted + coding[end:codon_end],
        ref_amino_acid=protein[codon],
        alt_amino_acid=protein[codon] if change.changes_nothing else change.inserted,
    )


def _protein_name(protein: str, change: ProteinChange, codon: int, last_codon: int) -> str | None:
    if not change.changes_nothing:
        return describe(protein, change)
    if codon != last_codon:
        return "p.="
    return f"p.{residue_name(protein[codon])}{codon + 1}="


def _protein_change(
    coding: str, protein: str, start: int, end: int, inserted: str
) -> ProteinChange | None:
    """Empty when the answer depends on letters after the coding sequence, which we don't store."""
    first_codon = start // 3
    if (len(inserted) - (end - start)) % 3:
        return _frameshift(coding, protein, start, end, inserted)
    end_codon = max(first_codon, -(-end // 3))
    changed = coding[first_codon * 3 : start] + inserted + coding[end : end_codon * 3]
    new = translate(changed)
    if first_codon == 0 and changed[:3] == coding[:3]:
        new = protein[0] + new[1:]  # A first codon that is not ATG still starts with methionine.
    change = compare(protein, first_codon, new, end_codon - first_codon)
    loses_stop = change.start + change.removed == len(protein) and STOP not in change.inserted
    return None if loses_stop and len(inserted) != end - start else change


def _frameshift(
    coding: str, protein: str, start: int, end: int, inserted: str
) -> ProteinChange | None:
    index = start // 3
    changed = coding[index * 3 : start] + inserted
    # Most new reading frames meet a stop quickly, so read on in small steps.
    residues, position, step = "", end, 300
    while STOP not in residues and position < len(coding):
        changed += coding[position : position + step]
        position += step
        residues = translate(changed)
    stop = residues.find(STOP)
    residues = residues if stop < 0 else residues[: stop + 1]
    if index == 0 and changed[:3] == coding[:3]:
        residues = protein[0] + residues[1:]
    kept = 0
    while kept < len(residues) and protein[index + kept : index + kept + 1] == residues[kept]:
        kept += 1
    if kept == len(residues) or index + kept >= len(protein) - 1:
        return None
    return ProteinChange(
        index + kept, len(protein) - index - kept, residues[kept:], is_frameshift=True
    )


def _coding_consequence(protein: str, change: ProteinChange, edit: _Edit) -> Consequence:
    if change.changes_nothing:
        return Consequence.SYNONYMOUS
    if change.start == 0:
        return Consequence.START_LOST
    if change.inserted.startswith(STOP):
        return Consequence.STOP_GAINED
    if change.is_frameshift:
        return Consequence.FRAMESHIFT
    if STOP in change.inserted:
        return Consequence.STOP_GAINED
    if change.start + change.removed == len(protein):
        return Consequence.STOP_LOST
    if len(edit.removed) == len(edit.inserted):
        same_length = change.removed == len(change.inserted)
        return Consequence.MISSENSE if same_length else Consequence.INFRAME_INDEL
    if not change.inserted:
        return Consequence.INFRAME_DELETION
    if not change.removed:
        return Consequence.INFRAME_INSERTION
    return Consequence.INFRAME_INDEL


def _coding_name(
    transcript: TranscriptModel, coding: str, offset: int, start: int, end: int, edit: _Edit
) -> str | None:
    """HGVS name for a change inside the coding sequence, for example c.1521_1523del."""
    removed, inserted = edit.removed, edit.inserted
    if removed and inserted:
        if len(removed) == len(inserted) == 1:
            return f"c.{start + 1}{removed}>{inserted}"
        return f"c.{_range(start, end)}delins{inserted}"

    # HGVS places a change in repeated letters as late as possible, but not past the exon.
    moving = removed or inserted
    exon_end = transcript.exon_end_after(max(start, end - 1) + offset) - offset + 1
    limit = min(exon_end, len(coding))
    while end < limit and moving[0] == coding[end]:
        moving = moving[1:] + moving[0]
        start, end = start + 1, end + 1
    if end >= limit:
        return None  # It may continue past the coding letters, which are all we store.
    if removed:
        return f"c.{_range(start, end)}del"
    if start >= len(moving) and coding[start - len(moving) : start] == moving:
        return f"c.{_range(start - len(moving), start)}dup"
    return f"c.{start}_{start + 1}ins{moving}" if start else None


def _range(start: int, end: int) -> str:
    return str(start + 1) if end - start == 1 else f"{start + 1}_{end}"
