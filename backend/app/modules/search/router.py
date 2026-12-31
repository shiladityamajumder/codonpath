"""Search endpoint."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.db.session import SessionDep
from app.modules.search import service
from app.modules.search.schemas import SearchResult
from app.modules.sources.service import ReleasesDep, cache_by_release

router = APIRouter(prefix="/search", tags=["Search"])


@router.get("", dependencies=[Depends(cache_by_release)])
async def search(
    q: Annotated[
        str,
        Query(min_length=1, max_length=120, examples=["HBB", "rs334", "HBB E7V", "sickle"]),
    ],
    session: SessionDep,
    releases: ReleasesDep,
) -> SearchResult:
    """Find genes, variants, proteins and conditions. Quick enough to use while typing."""
    return await service.search(session, releases, q)
