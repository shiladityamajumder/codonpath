"""Sitemap endpoint. The website turns these lists into its sitemap files."""

from fastapi import APIRouter, Depends

from app.db.session import SessionDep
from app.modules.sitemap import repository
from app.modules.sitemap.schemas import PageKind, PageList
from app.modules.sources.service import cache_by_release

router = APIRouter(prefix="/sitemap", tags=["Sitemap"], dependencies=[Depends(cache_by_release)])

_LISTS = {
    PageKind.GENES: repository.list_genes,
    PageKind.CONDITIONS: repository.list_conditions,
    PageKind.VARIANTS: repository.list_variants,
}


@router.get("/{kind}")
async def list_pages(kind: PageKind, session: SessionDep) -> PageList:
    """The pages that are worth finding in a search engine."""
    return PageList(keys=list(await _LISTS[kind](session)))
