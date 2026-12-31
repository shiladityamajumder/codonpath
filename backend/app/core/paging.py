"""Numbered pages, for lists that people read from A to Z."""

import math
from typing import Annotated

from fastapi import Query

from app.core.errors import NotFoundError

PAGE_SIZE = 100
PageNumber = Annotated[int, Query(ge=1, le=1000)]


def count_pages(total: int, page: int) -> int:
    """How many pages there are. Refuses a page after the last one."""
    pages = max(1, math.ceil(total / PAGE_SIZE))
    if page > pages:
        raise NotFoundError(f"This list has only {pages} pages.", code="page_not_found")
    return pages
