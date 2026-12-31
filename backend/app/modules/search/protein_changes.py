"""Finds the variants behind a protein change such as HBB E7V, also in older numbering.

Older papers often leave out the parts that are cut off a protein. Sickle cell disease is E6V there
and p.Glu7Val today; factor V Leiden is R506Q there and p.Arg534Gln today.
"""

from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.genes.models import Transcript
from app.modules.genes.repository import find_gene, find_main_transcript
from app.modules.proteins.repository import find_proteins
from app.modules.search import repository
from app.modules.search.interpret import ProteinChangeQuery
from app.modules.search.schemas import Suggestion, SuggestionKind
from app.science.amino_acids import find_amino_acid
from app.science.genetic_code import STOP, translate_coding_sequence

_VARIANTS_PER_CHANGE = 3


@dataclass(frozen=True, slots=True)
class ProteinChangeAnswer:
    # The current name, with the gene. Empty when we have no such variant.
    name: str | None
    suggestions: list[Suggestion]
    message: str | None = None


async def find_protein_change(
    session: AsyncSession, query: ProteinChangeQuery
) -> ProteinChangeAnswer | None:
    """Empty when the first word is not a gene."""
    gene = await find_gene(session, query.gene)
    if gene is None:
        aliases = await repository.find_genes_by_alias(session, query.gene)
        gene = aliases[0][0] if aliases else None
    transcript = await find_main_transcript(session, gene.id) if gene else None
    if gene is None or transcript is None or transcript.coding_sequence is None:
        return None
    # The stop counts as the last position, so that the loss of the stop can be found as well.
    protein = translate_coding_sequence(transcript.coding_sequence).rstrip(STOP) + STOP

    names, suggestions = [], []
    for shift in (0, *await _older_starts(session, transcript)):
        position = query.position + shift
        if not _has_residue(protein, position, query.before):
            continue
        name = query.name_at(position)
        found = await repository.find_protein_changes(
            session, transcript.id, position, name, _VARIANTS_PER_CHANGE
        )
        note = _note(query, name, is_older_numbering=shift > 0, count=len(found))
        if found:
            names.append(f"{gene.symbol} {name}")
        suggestions += [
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
    if suggestions:
        return ProteinChangeAnswer(names[0], suggestions)
    return ProteinChangeAnswer(None, [], _explain(gene.symbol, protein, query))


async def _older_starts(session: AsyncSession, transcript: Transcript) -> list[int]:
    """How many residues an older numbering may have left out. One is the first methionine."""
    linked = (await find_proteins(session, [transcript.id])).get(transcript.id)
    if linked is None or not linked.sequence_identical:
        return [1]
    ends = await repository.find_cut_off_ends(session, linked.id)
    return [1, *(end for end in ends if end != 1)]


def _note(
    query: ProteinChangeQuery, name: str, *, is_older_numbering: bool, count: int
) -> str | None:
    if is_older_numbering:
        return f"In older numbering, {query.typed} means {name}."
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
