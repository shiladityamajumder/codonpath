"""SQL for variants."""

from collections import defaultdict
from collections.abc import Iterable, Sequence

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.genes.models import Gene, Transcript
from app.modules.variants.models import (
    ClinvarKind,
    ClinvarRecord,
    ClinvarRecordCondition,
    Condition,
    Variant,
    VariantConsequence,
)


async def find_variants(session: AsyncSession, public_ids: Iterable[str]) -> Sequence[Variant]:
    rows = await session.scalars(select(Variant).where(Variant.public_id.in_(list(public_ids))))
    return rows.all()


async def find_by_rsid(session: AsyncSession, rsid: int) -> Sequence[Variant]:
    query = select(Variant).where(Variant.rsid == rsid)
    return (await session.scalars(query.order_by(Variant.position, Variant.alt))).all()


async def find_consequences(
    session: AsyncSession, variant_id: int
) -> Sequence[tuple[VariantConsequence, Transcript, Gene]]:
    rows = await session.execute(
        select(VariantConsequence, Transcript, Gene)
        .join(Transcript, Transcript.id == VariantConsequence.transcript_id)
        .join(Gene, Gene.id == Transcript.gene_id)
        .where(VariantConsequence.variant_id == variant_id)
        .order_by(Transcript.mane_status.desc(), Gene.symbol)
    )
    return [(row[0], row[1], row[2]) for row in rows]


async def find_transcripts_at(
    session: AsyncSession, chromosome: str, first: int, last: int
) -> Sequence[tuple[Transcript, Gene]]:
    rows = await session.execute(
        select(Transcript, Gene)
        .join(Gene, Gene.id == Transcript.gene_id)
        .where(
            Transcript.chromosome == chromosome,
            Transcript.start_position <= last,
            Transcript.end_position >= first,
        )
        .order_by(Transcript.mane_status.desc(), Gene.symbol)
    )
    return [(row[0], row[1]) for row in rows]


async def find_clinvar_records(
    session: AsyncSession, variant_ids: Iterable[int], kind: ClinvarKind | None = None
) -> Sequence[ClinvarRecord]:
    query = select(ClinvarRecord).where(ClinvarRecord.variant_id.in_(list(variant_ids)))
    if kind:
        query = query.where(ClinvarRecord.kind == kind)
    return (await session.scalars(query.order_by(ClinvarRecord.kind))).all()


async def find_conditions(
    session: AsyncSession, variant_id: int
) -> dict[ClinvarKind, list[Condition]]:
    rows = await session.execute(
        select(ClinvarRecordCondition.kind, Condition)
        .join(Condition, Condition.id == ClinvarRecordCondition.condition_id)
        .where(ClinvarRecordCondition.variant_id == variant_id)
        .order_by(func.lower(Condition.name))
    )
    conditions = defaultdict(list)
    for kind, condition in rows:
        conditions[kind].append(condition)
    return conditions


async def find_main_effects(
    session: AsyncSession, variant_ids: Iterable[int]
) -> dict[int, tuple[str, VariantConsequence]]:
    """Gene symbol and effect on the main reference transcript, for lists."""
    rows = await session.execute(
        select(Gene.symbol, VariantConsequence)
        .join(Transcript, Transcript.id == VariantConsequence.transcript_id)
        .join(Gene, Gene.id == Transcript.gene_id)
        .where(VariantConsequence.variant_id.in_(list(variant_ids)))
        # The last one wins: MANE Select before Plus Clinical, and a protein change before none.
        .order_by(Transcript.mane_status, VariantConsequence.hgvs_p.is_not(None))
    )
    return {effect.variant_id: (symbol, effect) for symbol, effect in rows}
