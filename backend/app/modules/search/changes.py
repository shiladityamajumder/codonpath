"""What the searches for protein changes and for DNA changes have in common.

A gene has one main transcript, and 73 genes have a few more for clinical use. The same variant has
another name on each: MUTYH Y179C in most papers is p.Tyr151Cys on the main transcript.
"""

from collections.abc import Sequence
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.genes.models import Gene, ManeStatus, Transcript
from app.modules.genes.repository import find_gene, find_transcripts
from app.modules.search.repository import find_genes_by_alias
from app.modules.search.schemas import Suggestion


@dataclass(frozen=True, slots=True)
class ChangeAnswer:
    """What we found on one transcript."""

    suggestions: Sequence[Suggestion] = ()
    # Why nothing was found.
    message: str | None = None
    # ClinVar does not have it, so we worked it out.
    is_calculated: bool = False


async def find_named_gene(
    session: AsyncSession, name: str
) -> tuple[Gene, Sequence[Transcript]] | None:
    """The gene with its transcripts, the main one first. Any name of the gene will do."""
    gene = await find_gene(session, name)
    if gene is None:
        aliases = await find_genes_by_alias(session, name)
        gene = aliases[0][0] if aliases else None
    transcripts = await find_transcripts(session, gene.id) if gene else []
    return (gene, transcripts) if gene and transcripts else None


def combine(answers: Sequence[ChangeAnswer]) -> ChangeAnswer:
    """Variants in ClinVar come first. The first answer is that of the main transcript."""
    main = answers[0]
    reported = [answer for answer in answers if answer.suggestions and not answer.is_calculated]
    calculated = [answer for answer in answers if answer.is_calculated]
    if reported and not main.is_calculated:
        calculated = []
    found: dict[str, Suggestion] = {}
    for answer in (*reported, *calculated[:1]):
        for suggestion in answer.suggestions:
            found.setdefault(suggestion.identifier, suggestion)
    return ChangeAnswer(tuple(found.values())) if found else main


def note_transcript(transcript: Transcript) -> str | None:
    if transcript.mane_status is ManeStatus.SELECT:
        return None
    return f"This is its name on {transcript.refseq_id}, another transcript of the gene."
