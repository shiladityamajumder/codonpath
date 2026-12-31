"""Finds the variants behind a protein change such as HBB E7V, also in older numbering.

Older papers often leave out the parts that are cut off a protein. Sickle cell disease is E6V there
and p.Glu7Val today; factor V Leiden is R506Q there and p.Arg534Gln today.
"""

from functools import partial

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.genes.models import Gene, Transcript
from app.modules.proteins.repository import find_proteins
from app.modules.search import repository
from app.modules.search.changes import ChangeAnswer, combine, find_named_gene, note_transcript
from app.modules.search.interpret import ProteinChangeQuery
from app.modules.search.schemas import Suggestion, SuggestionKind
from app.science.amino_acids import find_amino_acid
from app.science.genetic_code import STOP, translate_coding_sequence

_VARIANTS_PER_CHANGE = 3


async def find_protein_change(
    session: AsyncSession, query: ProteinChangeQuery
) -> ChangeAnswer | None:
    """Empty when the first word is not a gene."""
    named = await find_named_gene(session, query.gene)
    if named is None or named[1][0].coding_sequence is None:
        return None
    gene, transcripts = named
    current, older = [], []
    for transcript in transcripts:
        # The stop counts as the last position, so that the loss of the stop can be found as well.
        coding = transcript.coding_sequence or ""
        protein = translate_coding_sequence(coding).rstrip(STOP) + STOP
        find = partial(_find_on_transcript, session, query, gene, transcript, protein)
        current.append(await find(0))
        older += [await find(shift) for shift in await _older_starts(session, transcript)]
    return combine([*current, *older])


async def _find_on_transcript(
    session: AsyncSession,
    query: ProteinChangeQuery,
    gene: Gene,
    transcript: Transcript,
    protein: str,
    shift: int,
) -> ChangeAnswer:
    """`shift` is how many residues the numbering of the user leaves out."""
    position = query.position + shift
    if not _has_residue(protein, position, query.before):
        return ChangeAnswer(message=_explain(gene.symbol, protein, query))
    name = query.name_at(position)
    found = await repository.find_protein_changes(
        session, transcript.id, position, name, _VARIANTS_PER_CHANGE
    )
    if not found:
        return ChangeAnswer(message=_explain(gene.symbol, protein, query))
    note: str | None
    if shift:
        note = f"In older numbering, {query.typed} means {name}."
    else:
        note = note_transcript(transcript) or _note(query, len(found))
    return ChangeAnswer(
        [
            Suggestion(
                kind=SuggestionKind.VARIANT,
                identifier=variant.public_id,
                title=f"{gene.symbol} {name}",
                context=", ".join(
                    part for part in (effect.hgvs_c, variant.rsid and f"rs{variant.rsid}") if part
                )
                or None,
                note=note,
            )
            for variant, effect in found
        ]
    )


async def _older_starts(session: AsyncSession, transcript: Transcript) -> list[int]:
    """How many residues an older numbering may have left out. One is the first methionine."""
    linked = (await find_proteins(session, [transcript.id])).get(transcript.id)
    if linked is None or not linked.sequence_identical:
        return [1]
    ends = await repository.find_cut_off_ends(session, linked.id)
    return [1, *(end for end in ends if end != 1)]


def _note(query: ProteinChangeQuery, count: int) -> str | None:
    if query.after == "Ter" and query.typed[-1] in "Xx":
        return "X is an older sign for a stop."
    if query.has_frameshift_details and count > 1:
        return "Several changes shift the frame here. Compare their DNA names."
    return None


def _has_residue(protein: str, position: int, three_letter: str) -> bool:
    if three_letter == "Ter":
        return position == len(protein)
    amino_acid = find_amino_acid(three_letter)
    return (
        amino_acid is not None
        and position <= len(protein)
        and protein[position - 1] == amino_acid.code
    )


def _explain(symbol: str, protein: str, query: ProteinChangeQuery) -> str:
    length = len(protein) - 1
    last_position = query.last[1] if query.last else query.position
    if last_position > length + (query.before == "Ter"):
        return f"The protein of {symbol} has only {length:,} amino acids."
    for residue, position in (
        (query.before, query.position),
        *([query.last] if query.last else []),
    ):
        if not _has_residue(protein, position, residue):
            found = _describe(protein[position - 1])
            return f"Position {position} of {symbol} is {found}, not {_describe(residue)}."
    return f"ClinVar has no variant {symbol} {query.name_at(query.position)}."


def _describe(residue: str) -> str:
    if residue in (STOP, "Ter"):
        return "the stop"
    amino_acid = find_amino_acid(residue)
    return f"{amino_acid.name.lower()} ({amino_acid.three_letter})" if amino_acid else residue
