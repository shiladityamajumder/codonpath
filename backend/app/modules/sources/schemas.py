"""API shapes for data sources."""

from datetime import date, datetime

from app.core.schemas import APIModel
from app.modules.sources.models import Source


class SourceRef(APIModel):
    """Where the values in a response come from."""

    source: Source
    name: str
    version: str
    released_on: date | None


class SourceDetail(SourceRef):
    used_for: str
    website: str
    credit: str
    license: str | None
    file_url: str
    loaded_at: datetime | None
    row_count: int | None
    # Why rows were left out, and how many: {"no exact letters": 20811}
    skipped: dict[str, int]


class LiveSource(APIModel):
    """Asked at the moment a visitor needs it, so it has no version here."""

    name: str
    used_for: str
    website: str
    credit: str
    license: str | None


class SourceList(APIModel):
    genome_build: str = "GRCh38"
    sources: list[SourceDetail]
    live_sources: list[LiveSource]
