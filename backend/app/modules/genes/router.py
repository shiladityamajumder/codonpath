"""Gene endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, Request, Response

from app.core.errors import Problem
from app.core.paging import PageNumber
from app.db.session import SessionDep
from app.modules.genes import service
from app.modules.genes.repository import VariantFilter
from app.modules.genes.schemas import GeneDetail, GenePage, GeneVariantPage, VariantMap
from app.modules.sources.service import ReleasesDep, cache_by_release
from app.modules.variants.models import ClassificationGroup
from app.science.consequence import Consequence

router = APIRouter(
    prefix="/genes",
    tags=["Genes"],
    dependencies=[Depends(cache_by_release)],
    responses={404: {"model": Problem}},
)

GeneName = Annotated[
    str, Path(max_length=30, description="Symbol, Ensembl ID or HGNC ID", examples=["HBB"])
]
Residue = Annotated[int | None, Query(ge=1, le=100_000)]


@router.get("")
async def list_genes(
    session: SessionDep,
    releases: ReleasesDep,
    chromosome: Annotated[str, Query(pattern="^([1-9]|1[0-9]|2[0-2]|X|Y)$")],
    page: PageNumber = 1,
) -> GenePage:
    """All genes of a chromosome that have an agreed reference transcript."""
    return await service.list_genes(session, releases, chromosome, page)


@router.get("/{symbol}")
async def get_gene(symbol: GeneName, session: SessionDep, releases: ReleasesDep) -> GeneDetail:
    """A gene, its reference transcripts and exons, and the protein it makes.

    Also finds a gene by a symbol it used to have. `symbol` in the answer is the current one.
    """
    return await service.get_gene(session, releases, symbol)


@router.get("/{symbol}/variants")
async def list_variants(
    symbol: GeneName,
    session: SessionDep,
    releases: ReleasesDep,
    consequence: Annotated[list[Consequence], Query()] = [],  # noqa: B006 - FastAPI copies it
    classification: Annotated[list[ClassificationGroup], Query()] = [],  # noqa: B006
    min_stars: Annotated[int, Query(alias="minStars", ge=0, le=4)] = 0,
    first: Annotated[Residue, Query(alias="from", description="First protein position")] = None,
    last: Annotated[Residue, Query(alias="to", description="Last protein position")] = None,
    condition: Annotated[str | None, Query(max_length=300, description="Condition key")] = None,
    cursor: Annotated[str | None, Query(max_length=64)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> GeneVariantPage:
    """The variants of a gene's main transcript, page by page."""
    wanted = VariantFilter(consequence, classification, min_stars, first, last)
    return await service.list_variants(session, releases, symbol, wanted, condition, cursor, limit)


@router.get("/{symbol}/variant-map", response_model=VariantMap)
async def get_variant_map(
    symbol: GeneName,
    request: Request,
    response: Response,
    session: SessionDep,
    releases: ReleasesDep,
) -> Response:
    """All variants of a gene in one small answer, for drawing them along the protein."""
    content = await service.get_variant_map(session, releases, request.app.state.cache, symbol)
    # Returning our own response drops the headers that were set earlier, so pass them on.
    return Response(content, media_type="application/json", headers=dict(response.headers))
