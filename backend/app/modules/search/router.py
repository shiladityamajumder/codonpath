"""Search endpoint."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.modules.search import service
from app.modules.search.schemas import SearchResult

router = APIRouter(prefix="/search", tags=["Search"])


@router.get("")
async def search(
    q: Annotated[
        str,
        Query(min_length=1, max_length=64, examples=["HBB", "rs334", "P68871", "HBB E7V"]),
    ],
) -> SearchResult:
    """Explain what the search text could refer to."""
    return service.interpret(q)
