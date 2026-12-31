"""SQL for the sitemap.

It lists only pages with enough on them. Search engines rank a site lower when it submits many
pages that are almost empty. All other pages can still be found through links and our own search.
"""

from collections.abc import Sequence

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.genes.models import Gene
from app.modules.variants.models import (
    ClinvarKind,
    ClinvarRecord,
    Condition,
    ConditionGene,
    GeneVariantCount,
    Variant,
)

# Three stars mean that a panel of experts reviewed the variant.
_FEWEST_STARS = 3
_FEWEST_PATHOGENIC = 10
# The sitemap format allows no more than this in one file.
_MOST = 50_000


async def list_genes(session: AsyncSession) -> Sequence[str]:
    """Genes with at least one variant."""
    query = select(Gene.symbol).join(GeneVariantCount, GeneVariantCount.gene_id == Gene.id)
    return (await session.scalars(query.order_by(Gene.symbol).limit(_MOST))).all()


async def list_conditions(session: AsyncSession) -> Sequence[str]:
    """Conditions with enough pathogenic variants. Without an ID, a name is often only a label."""
    query = (
        select(Condition.medgen_id)
        .join(ConditionGene, ConditionGene.condition_id == Condition.id)
        .where(Condition.medgen_id.is_not(None))
        .group_by(Condition.medgen_id)
        .having(func.sum(ConditionGene.pathogenic_count) >= _FEWEST_PATHOGENIC)
        .order_by(Condition.medgen_id)
        .limit(_MOST)
    )
    return [key for key in await session.scalars(query) if key]


async def list_variants(session: AsyncSession) -> Sequence[str]:
    """Variants that experts have reviewed."""
    query = (
        select(Variant.public_id)
        .join(ClinvarRecord, ClinvarRecord.variant_id == Variant.id)
        .where(ClinvarRecord.kind == ClinvarKind.GERMLINE, ClinvarRecord.stars >= _FEWEST_STARS)
        .order_by(ClinvarRecord.stars.desc(), Variant.id)
        .limit(_MOST)
    )
    return (await session.scalars(query)).all()
