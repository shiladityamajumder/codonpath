"""SQL for proteins."""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.genes.models import Gene, Transcript
from app.modules.proteins.models import Protein, ProteinFeature, ProteinLink, Structure


@dataclass(frozen=True, slots=True)
class LinkedProtein:
    id: int
    accession: str
    name: str
    length: int
    sequence_identical: bool


async def find_protein(session: AsyncSession, accession: str) -> Protein | None:
    found: Protein | None = await session.scalar(
        select(Protein).where(Protein.accession == accession.upper())
    )
    return found


async def find_features(session: AsyncSession, protein_id: int) -> Sequence[ProteinFeature]:
    query = select(ProteinFeature).where(ProteinFeature.protein_id == protein_id)
    return (
        await session.scalars(query.order_by(ProteinFeature.start_position, ProteinFeature.id))
    ).all()


async def find_genes(
    session: AsyncSession, protein_id: int
) -> Sequence[tuple[Gene, Transcript, bool]]:
    rows = await session.execute(
        select(Gene, Transcript, ProteinLink.sequence_identical)
        .join(Transcript, Transcript.gene_id == Gene.id)
        .join(ProteinLink, ProteinLink.transcript_id == Transcript.id)
        .where(ProteinLink.protein_id == protein_id)
        .order_by(Gene.symbol, Transcript.mane_status.desc())
    )
    return [(row[0], row[1], row[2]) for row in rows]


async def find_proteins(
    session: AsyncSession, transcript_ids: Iterable[int]
) -> dict[int, LinkedProtein]:
    """The protein of each transcript. If there are two, the one with the same sequence."""
    rows = await session.execute(
        select(
            ProteinLink.transcript_id,
            Protein.id,
            Protein.accession,
            Protein.name,
            Protein.length,
            ProteinLink.sequence_identical,
        )
        .join(Protein, Protein.id == ProteinLink.protein_id)
        .where(ProteinLink.transcript_id.in_(list(transcript_ids)))
        # The last one wins in the dictionary below.
        .order_by(ProteinLink.sequence_identical, Protein.accession.desc())
    )
    return {row[0]: LinkedProtein(*row[1:]) for row in rows}


async def find_features_at(
    session: AsyncSession, protein_id: int, position: int
) -> Sequence[ProteinFeature]:
    rows = await session.scalars(
        select(ProteinFeature)
        .where(
            ProteinFeature.protein_id == protein_id,
            ProteinFeature.start_position <= position,
            ProteinFeature.end_position >= position,
            # A disulfide bond is stored as a range, but only touches its two ends.
            or_(
                ProteinFeature.kind != "Disulfide bond",
                ProteinFeature.start_position == position,
                ProteinFeature.end_position == position,
            ),
        )
        .order_by(ProteinFeature.start_position, ProteinFeature.id)
    )
    return rows.all()


async def find_structure(session: AsyncSession, protein_id: int) -> Structure | None:
    query = select(Structure).where(Structure.protein_id == protein_id)
    return (await session.scalars(query.order_by(Structure.start_position).limit(1))).first()
