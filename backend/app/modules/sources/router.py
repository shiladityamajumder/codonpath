"""Sources endpoint."""

from fastapi import APIRouter, Depends

from app.modules.sources.catalog import ENSEMBL
from app.modules.sources.schemas import LiveSource, SourceList
from app.modules.sources.service import ReleasesDep, cache_by_release

router = APIRouter(prefix="/sources", tags=["Sources"])


@router.get("", dependencies=[Depends(cache_by_release)])
async def list_sources(releases: ReleasesDep) -> SourceList:
    """Every source we use: its version, date, terms, and what we left out."""
    return SourceList(sources=releases.details(), live_sources=[LiveSource.model_validate(ENSEMBL)])
