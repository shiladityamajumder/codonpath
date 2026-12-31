"""Finds the variant behind a DNA name such as CFTR c.1624G>T or NM_000492.4:c.1624G>T."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.modules.genes.models import Gene, Transcript
from app.modules.genes.repository import find_exons
from app.modules.genes.transcripts import to_model
from app.modules.search import repository
from app.modules.search.changes import ChangeAnswer, combine, find_named_gene, note_transcript
from app.modules.search.interpret import DnaChangeQuery
from app.modules.search.schemas import Suggestion, SuggestionKind
from app.modules.sources.service import Releases
from app.modules.variants.identifiers import VariantId
from app.modules.variants.service import get_variant
from app.science.consequence import find_effect
from app.science.dna_name import DnaChangeKind, DnaName, Point
from app.science.genetic_code import reverse_complement
from app.science.transcript import TranscriptModel

_MOST_VARIANTS = 3
_LONGEST_SHOWN = 12


async def find_dna_change(
    session: AsyncSession, releases: Releases, query: DnaChangeQuery
) -> ChangeAnswer | None:
    """Empty when the first word is not a gene."""
    if query.transcript:
        found = await repository.find_transcript(session, query.transcript)
        if found is None:
            return ChangeAnswer(message=_explain_unknown_transcript(query))
        gene, transcripts = found[1], [found[0]]
    else:
        named = await find_named_gene(session, query.gene)
        if named is None:
            return None
        gene, transcripts = named[0], list(named[1])
    if not query.name.has_prefix:
        return ChangeAnswer(
            message="DNA names start with “c.”, as in CFTR c.1624G>T. Older papers without it often"
            " count from another letter, so check the number first.",
        )
    return combine(
        [
            await _find_on_transcript(session, releases, query, gene, transcript)
            for transcript in transcripts
        ]
    )


async def _find_on_transcript(
    session: AsyncSession,
    releases: Releases,
    query: DnaChangeQuery,
    gene: Gene,
    transcript: Transcript,
) -> ChangeAnswer:
    name = query.name
    if transcript.chromosome is None:
        return ChangeAnswer(
            message=f"We can't look up DNA names in {gene.symbol}. Its main transcript has no place"
            " on the chromosomes of GRCh38.",
        )

    exons = await find_exons(session, [transcript.id])
    model = to_model(transcript, exons[transcript.id])
    if model and model.protein:
        if problem := _find_problem(gene.symbol, model, name):
            return ChangeAnswer(message=problem)
        place = _to_chromosome(model, name)
    else:
        model = place = None  # We can still look for the same name.

    names = {str(name)}
    if place and name.kind is DnaChangeKind.SUBSTITUTION:
        names.clear()  # One letter has one place on the chromosome, so that is all we need.
    elif model and place and place.ref and place.alt:
        # The same change can be written at several places in repeated letters. Use the last one.
        names |= {find_effect(model, place.position, place.ref, place.alt).hgvs_c or str(name)}
    public_id = str(place) if place else None
    variants = await repository.find_dna_changes(
        session, transcript.id, names, public_id, _MOST_VARIANTS
    )
    if variants:
        suggestions = [
            Suggestion(
                kind=SuggestionKind.VARIANT,
                identifier=variant.public_id,
                title=f"{gene.symbol} {effect.hgvs_c or name}",
                context=", ".join(
                    part for part in (effect.hgvs_p, variant.rsid and f"rs{variant.rsid}") if part
                )
                or None,
                note=_note_version(query, transcript)
                or _note_other_name(name, effect.hgvs_c)
                or (None if query.transcript else note_transcript(transcript)),
            )
            for variant, effect in variants
        ]
        return ChangeAnswer(suggestions)
    calculated = (
        await _calculate(session, releases, public_id, transcript.refseq_id) if public_id else None
    )
    if calculated:
        return ChangeAnswer([calculated], is_calculated=True)
    return ChangeAnswer(message=f"ClinVar has no variant {gene.symbol} {name}.")


async def _calculate(
    session: AsyncSession, releases: Releases, public_id: str, transcript: str
) -> Suggestion | None:
    try:
        variant = await get_variant(session, releases, public_id)
    except AppError:
        return None
    effect = next((e for e in variant.effects if e.transcript_id == transcript), None)
    if effect is None:
        return None
    return Suggestion(
        kind=SuggestionKind.VARIANT,
        identifier=variant.id,
        title=f"{effect.gene_symbol} {effect.hgvs_c or variant.id}",
        context=effect.hgvs_p,
        note="Not in ClinVar. We calculated what it would do.",
    )


def _explain_unknown_transcript(query: DnaChangeQuery) -> str:
    return (
        f"We don't have {query.transcript}. We use one main transcript for each gene, and other"
        " transcripts can number their letters differently."
    )


def _note_version(query: DnaChangeQuery, transcript: Transcript) -> str | None:
    ours = (transcript.refseq_id, transcript.ensembl_id)
    if not query.transcript or "." not in query.transcript or query.transcript in ours:
        return None
    current = ours[0] if query.transcript.startswith("N") else ours[1]
    return f"We use the current version of this transcript, {current}."


def _note_other_name(name: DnaName, stored: str | None) -> str | None:
    if stored is None or stored == str(name):
        return None
    return f"{name} and {stored} are the same change."


def _find_problem(symbol: str, model: TranscriptModel, name: DnaName) -> str | None:
    """Why the name can't be right, in words for the user."""
    coding = model.coding_sequence or ""
    for point in (name.first, name.last):
        location = point.locate(model)
        if location is None:
            return f"The coding sequence of {symbol} has only {len(coding):,} letters."
        if model.find_reading(location) is None:
            letter = Point(point.side, point.number)
            return (
                f"{symbol} has no place {point}. Letter {letter} is not at that end of an exon, or"
                " the intron is shorter."
            )
    if not name.is_coding:
        return None
    if name.last.number < name.first.number:
        return f"The positions in {name} are in the wrong order."
    found = coding[name.first.number - 1 : name.last.number]
    if not name.old or name.old == found or name.kind is DnaChangeKind.INSERTION:
        return None
    if len(found) == 1:
        return f"Letter {name.first} in the coding sequence of {symbol} is {found}, not {name.old}."
    if len(found) > _LONGEST_SHOWN:
        return f"The letters {name.old} are not at {name.first} to {name.last} in {symbol}."
    return (
        f"Letters {name.first} to {name.last} in the coding sequence of {symbol} are {found},"
        f" not {name.old}."
    )


def _to_chromosome(model: TranscriptModel, name: DnaName) -> VariantId | None:
    """The change as a VCF file writes it. Empty when that needs letters that we don't store."""
    first, last = (point.locate(model) for point in (name.first, name.last))
    if first is None or last is None:
        return None
    start, end = model.find_reading(first), model.find_reading(last)
    if start is None or end is None:
        return None
    if name.kind is DnaChangeKind.SUBSTITUTION:
        return _on_forward_strand(model, start, name.old, name.new)
    if not name.is_coding or name.kind is DnaChangeKind.REPEAT:
        return None

    coding = model.coding_sequence or ""
    index = name.first.number - 1
    old = coding[index : name.last.number]
    if end - start + 1 != len(old):
        return None  # It reaches across an intron.
    match name.kind:
        case DnaChangeKind.DUPLICATION:
            new = old + old
        case DnaChangeKind.INVERSION:
            new = reverse_complement(old)
            if new == old:
                return None
        case DnaChangeKind.INSERTION:
            if len(old) != 2:
                return None
            new = old[0] + name.new + old[1]
        case _:
            new = name.new
    if not new:
        # A deletion is written with the unchanged letter that comes before it on the chromosome.
        before = index - 1 if model.strand == 1 else name.last.number
        beside = start - 1 if model.strand == 1 else end + 1
        if not 0 <= before < len(coding) or model.locate_reading(beside).intron:
            return None
        letter = coding[before]
        old, new = (letter + old, letter) if model.strand == 1 else (old + letter, letter)
        start = beside if model.strand == 1 else start
    return _on_forward_strand(model, start, old, new)


def _on_forward_strand(model: TranscriptModel, start: int, old: str, new: str) -> VariantId:
    if model.strand == 1:
        return VariantId(model.chromosome, start, old, new).trimmed()
    lowest = -(start + len(old) - 1)
    ref, alt = reverse_complement(old), reverse_complement(new)
    return VariantId(model.chromosome, lowest, ref, alt).trimmed()
