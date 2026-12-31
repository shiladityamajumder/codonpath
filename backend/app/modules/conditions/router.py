"""Condition endpoint."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query

from app.core.errors import NotFoundError, Problem
from app.core.paging import PAGE_SIZE, PageNumber, count_pages
from app.db.session import SessionDep
from app.modules.conditions import repository
from app.modules.conditions.schemas import (
    ConditionDetail,
    ConditionGeneInfo,
    ConditionListItem,
    ConditionPage,
)
from app.modules.sources.models import Source
from app.modules.sources.service import ReleasesDep, cache_by_release
from app.modules.variants.schemas import ConditionRef

_MOST_GENES = 100
_GENES_NAMED = 3

router = APIRouter(
    prefix="/conditions",
    tags=["Conditions"],
    dependencies=[Depends(cache_by_release)],
    responses={404: {"model": Problem}},
)


@router.get("")
async def list_conditions(
    session: SessionDep,
    releases: ReleasesDep,
    letter: Annotated[
        str, Query(pattern="^([A-Z]|other)$", description="First letter of the name")
    ] = "A",
    page: PageNumber = 1,
) -> ConditionPage:
    """All conditions that start with a letter. `other` is for names such as "3-M syndrome"."""
    first = None if letter == "other" else letter
    total = await repository.count_conditions(session, first)
    page_count = count_pages(total, page)
    found = await repository.list_conditions(session, first, (page - 1) * PAGE_SIZE, PAGE_SIZE)
    genes = await repository.find_top_genes(session, [condition.id for condition in found])
    return ConditionPage(
        conditions=[
            ConditionListItem(
                key=ConditionRef.of(condition).key,
                name=condition.name,
                gene_count=len(genes.get(condition.id, [])),
                genes=genes.get(condition.id, [])[:_GENES_NAMED],
            )
            for condition in found
        ],
        total=total,
        page=page,
        page_count=page_count,
        sources=releases.refs(Source.CLINVAR, Source.HGNC),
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
