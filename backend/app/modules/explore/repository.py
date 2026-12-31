"""SQL for the Explore page."""

from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any

from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.genes.models import Gene, ManeStatus, Transcript
from app.modules.genes.repository import PlacedGene, select_placed_genes
from app.modules.variants.models import Condition, GeneVariantCount


@dataclass(frozen=True, slots=True)
class PartCount:
    """How many genes begin in one part of a chromosome. Parts are counted from 0."""

    chromosome: str
    part: int
    genes: int


async def count_all_conditions(session: AsyncSession) -> int:
    return await session.scalar(select(func.count(Condition.id))) or 0


async def count_genes_by_part(session: AsyncSession, part_length: int) -> Sequence[PartCount]:
    """Parts in which no gene begins are left out."""
    part = (Transcript.start_position - 1) // part_length
    query: Select[*tuple[Any, ...]] = (
        select(Transcript.chromosome, part, func.count())
        .where(Transcript.mane_status == ManeStatus.SELECT, Transcript.chromosome.is_not(None))
        .group_by(Transcript.chromosome, part)
    )
    return [PartCount(*row) for row in await session.execute(query)]


async def find_top_genes_by_chromosome(
    session: AsyncSession, limit: int
) -> dict[str, list[PlacedGene]]:
    """Those with the most pathogenic variants first."""
    rank = func.row_number().over(
        partition_by=Transcript.chromosome,
        order_by=(GeneVariantCount.pathogenic_count.desc(), Gene.symbol),
    )
    ranked = (
        select_placed_genes()
        .where(GeneVariantCount.pathogenic_count > 0)
        .add_columns(rank.label("rank"))
        .subquery()
    )
    rows = await session.execute(select(ranked).where(ranked.c.rank <= limit).order_by("rank"))
    genes = defaultdict(list)
    for *columns, _ in rows:
        gene = PlacedGene(*columns)
        genes[gene.chromosome].append(gene)
    return genes
