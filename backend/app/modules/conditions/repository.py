"""SQL for conditions."""

from collections.abc import Sequence

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.genes.models import Gene
from app.modules.variants.models import Condition, ConditionGene


async def find_condition(session: AsyncSession, key: str) -> Condition | None:
    """By MedGen ID, or by name for the conditions that have no ID."""
    found = await session.scalar(select(Condition).where(Condition.medgen_id == key.upper()))
    if found is None:
        found = await session.scalar(select(Condition).where(Condition.name == key).limit(1))
    return found


async def count_genes(session: AsyncSession, condition_id: int) -> int:
    query = select(func.count()).where(ConditionGene.condition_id == condition_id)
    return await session.scalar(query) or 0


async def find_genes(
    session: AsyncSession, condition_id: int, limit: int
) -> Sequence[tuple[Gene, ConditionGene]]:
    rows = await session.execute(
        select(Gene, ConditionGene)
        .join(Gene, Gene.id == ConditionGene.gene_id)
        .where(ConditionGene.condition_id == condition_id)
        .order_by(
            ConditionGene.pathogenic_count.desc(), ConditionGene.variant_count.desc(), Gene.symbol
        )
        .limit(limit)
    )
    return [(row[0], row[1]) for row in rows]
