"""Explore endpoint."""

from fastapi import APIRouter, Depends

from app.db.session import SessionDep
from app.modules.explore import service
from app.modules.explore.schemas import ExploreOverview
from app.modules.sources.service import ReleasesDep, cache_by_release

router = APIRouter(prefix="/explore", tags=["Explore"], dependencies=[Depends(cache_by_release)])


@router.get("")
async def get_overview(session: SessionDep, releases: ReleasesDep) -> ExploreOverview:
    """Well-known conditions by topic, and all chromosomes with their most reported genes."""
    return await service.get_overview(session, releases)
