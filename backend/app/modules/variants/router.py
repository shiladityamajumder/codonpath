"""Variant endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Request, Response

from app.core.errors import Problem
from app.db.session import SessionDep
from app.modules.sources.service import ReleasesDep, cache_by_release
from app.modules.variants import rsids, service
from app.modules.variants.schemas import RsidResult, VariantDetail

router = APIRouter(tags=["Variants"], responses={404: {"model": Problem}})


@router.get("/variants/{variant_id}", dependencies=[Depends(cache_by_release)])
async def get_variant(
    variant_id: Annotated[str, Path(max_length=300, examples=["11-5227002-T-A"])],
    session: SessionDep,
    releases: ReleasesDep,
) -> VariantDetail:
    """One letter change: what it does, and what ClinVar says about it.

    Changes that ClinVar does not have are calculated, when they are inside a coding sequence.
    """
    return await service.get_variant(session, releases, variant_id)


@router.get("/rsids/{rsid}", responses={502: {"model": Problem}, 504: {"model": Problem}})
async def get_rsid(
    rsid: Annotated[str, Path(pattern=r"^[rR][sS][1-9]\d{0,11}$", examples=["rs334"])],
    request: Request,
    response: Response,
    session: SessionDep,
    releases: ReleasesDep,
) -> RsidResult:
    """All letter changes that share one rsID. One rsID can mean several changes."""
    result = await rsids.get_rsid(session, releases, request.app.state.ensembl, int(rsid[2:]))
    if result.live_lookup == "done":
        response.headers["Cache-Control"] = "public, max-age=300"
    return result
