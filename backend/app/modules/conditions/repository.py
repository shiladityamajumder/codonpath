"""SQL for conditions."""

import string
from collections import defaultdict
from collections.abc import Collection, Iterable, Sequence

from sqlalchemy import ColumnElement, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.genes.models import Gene
from app.modules.variants.models import Condition, ConditionGene


async def find_condition(session: AsyncSession, key: str) -> Condition | None:
    """By MedGen ID, or by name for the conditions that have no ID."""
    found = await session.scalar(select(Condition).where(Condition.medgen_id == key.upper()))
    if found is None:
        found = await session.scalar(select(Condition).where(Condition.name == key).limit(1))
    return found


async def find_conditions(session: AsyncSession, medgen_ids: Collection[str]) -> list[Condition]:
    query = select(Condition).where(Condition.medgen_id.in_(medgen_ids))
    return list(await session.scalars(query))


def _starts_with(letter: str | None) -> ColumnElement[bool]:
    """`None` stands for everything that does not start with a letter from A to Z."""
    first = func.upper(func.left(Condition.name, 1))
    return first == letter if letter else first.not_in(list(string.ascii_uppercase))


async def count_conditions(session: AsyncSession, letter: str | None) -> int:
    return await session.scalar(select(func.count(Condition.id)).where(_starts_with(letter))) or 0


async def list_conditions(
    session: AsyncSession, letter: str | None, offset: int, limit: int
) -> Sequence[Condition]:
    rows = await session.scalars(
        select(Condition)
        .where(_starts_with(letter))
        .order_by(func.lower(Condition.name), Condition.id)
        .offset(offset)
        .limit(limit)
    )
    return rows.all()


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


async def find_top_genes(
    session: AsyncSession, condition_ids: Iterable[int]
) -> dict[int, list[str]]:
    """Gene symbols per condition, those with the most pathogenic variants first."""
    rows = await session.execute(
        select(ConditionGene.condition_id, Gene.symbol)
        .join(Gene, Gene.id == ConditionGene.gene_id)
        .where(ConditionGene.condition_id.in_(list(condition_ids)))
        .order_by(
            ConditionGene.pathogenic_count.desc(), ConditionGene.variant_count.desc(), Gene.symbol
        )
    )
    symbols = defaultdict(list)
    for condition_id, symbol in rows:
        symbols[condition_id].append(symbol)
    return symbols
