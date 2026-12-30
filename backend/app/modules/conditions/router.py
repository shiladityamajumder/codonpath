"""Condition endpoint."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path

from app.core.errors import NotFoundError, Problem
from app.db.session import SessionDep
from app.modules.conditions import repository
from app.modules.conditions.schemas import ConditionDetail, ConditionGeneInfo
from app.modules.sources.models import Source
from app.modules.sources.service import ReleasesDep, cache_by_release
from app.modules.variants.schemas import ConditionRef

_MOST_GENES = 100

router = APIRouter(
    prefix="/conditions",
    tags=["Conditions"],
    dependencies=[Depends(cache_by_release)],
    responses={404: {"model": Problem}},
)


# Some names contain a slash, so the key may be more than one part of the address.
@router.get("/{key:path}")
async def get_condition(
    key: Annotated[str, Path(max_length=300, examples=["C0002895"])],
    session: SessionDep,
    releases: ReleasesDep,
) -> ConditionDetail:
    """A disease or trait, and the genes with variants reported for it."""
    condition = await repository.find_condition(session, key)
    if condition is None:
        raise NotFoundError(f"ClinVar has no condition {key}.", code="condition_not_found")
    rows = await repository.find_genes(session, condition.id, _MOST_GENES)
    return ConditionDetail(
        condition=ConditionRef.of(condition),
        gene_count=await repository.count_genes(session, condition.id),
        genes=[
            ConditionGeneInfo(
                symbol=gene.symbol,
                name=gene.name,
                variant_count=count.variant_count,
                pathogenic_count=count.pathogenic_count,
            )
            for gene, count in rows
        ],
        sources=releases.refs(Source.CLINVAR, Source.HGNC),
    )
