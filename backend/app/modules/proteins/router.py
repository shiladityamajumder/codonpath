"""Protein endpoint."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path

from app.core.errors import Problem
from app.db.session import SessionDep
from app.modules.proteins import service
from app.modules.proteins.schemas import ProteinDetail
from app.modules.sources.service import ReleasesDep, cache_by_release

router = APIRouter(
    prefix="/proteins",
    tags=["Proteins"],
    dependencies=[Depends(cache_by_release)],
    responses={404: {"model": Problem}},
)


@router.get("/{accession}")
async def get_protein(
    accession: Annotated[str, Path(max_length=15, examples=["P68871"])],
    session: SessionDep,
    releases: ReleasesDep,
) -> ProteinDetail:
    """A protein: what it does, its parts, its properties and its predicted shape."""
    return await service.get_protein(session, releases, accession)
