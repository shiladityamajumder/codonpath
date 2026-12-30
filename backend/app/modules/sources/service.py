"""Which data versions are in use. Every answer names them, and browsers cache by them."""

import hashlib
import time
from collections.abc import Sequence
from typing import Annotated

from fastapi import Depends, Request, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotModifiedError
from app.db.session import SessionDep
from app.modules.sources.catalog import CATALOG
from app.modules.sources.models import DataRelease, ReleaseStatus, Source
from app.modules.sources.schemas import SourceDetail, SourceRef

_REMEMBER_SECONDS = 30
_CACHE_CONTROL = "public, max-age=300, stale-while-revalidate=86400"


class Releases:
    """The data versions in use at this moment."""

    def __init__(self, rows: Sequence[DataRelease]) -> None:
        self._rows = {row.source: row for row in rows}
        loads = sorted(f"{row.source}:{row.version}:{row.loaded_at}" for row in rows)
        # Changes whenever any source is loaded again.
        self.fingerprint = hashlib.sha256("|".join(loads).encode()).hexdigest()[:16]

    def refs(self, *sources: Source) -> list[SourceRef]:
        return [
            SourceRef(
                source=source,
                name=CATALOG[source].name,
                version=self._rows[source].version,
                released_on=self._rows[source].released_on,
            )
            for source in sources
            if source in self._rows
        ]

    def details(self) -> list[SourceDetail]:
        return [
            SourceDetail(
                **self.refs(source)[0].model_dump(),
                used_for=info.used_for,
                website=info.website,
                credit=info.credit,
                license=info.license,
                file_url=self._rows[source].file_url,
                loaded_at=self._rows[source].loaded_at,
                row_count=self._rows[source].row_count,
                skipped={
                    reason: count
                    for reason, count in self._rows[source].report.get("skipped", {}).items()
                    if count
                },
            )
            for source, info in CATALOG.items()
            if source in self._rows
        ]


class ReleaseMemory:
    """Remembers the answer for a moment, so that not every request asks the database."""

    def __init__(self) -> None:
        self._releases: Releases | None = None
        self._until = 0.0

    async def current(self, session: AsyncSession) -> Releases:
        if self._releases is None or time.monotonic() >= self._until:
            rows = await session.scalars(
                select(DataRelease).where(DataRelease.status == ReleaseStatus.CURRENT)
            )
            self._releases = Releases(rows.all())
            self._until = time.monotonic() + _REMEMBER_SECONDS
        return self._releases


async def current_releases(request: Request, session: SessionDep) -> Releases:
    memory: ReleaseMemory = request.app.state.releases
    return await memory.current(session)


ReleasesDep = Annotated[Releases, Depends(current_releases)]


async def cache_by_release(request: Request, response: Response, releases: ReleasesDep) -> None:
    """Our data only changes when a new version is loaded, so until then "nothing new" is enough."""
    tag = f'"{request.app.state.settings.build_id[:12]}-{releases.fingerprint}"'
    if tag in request.headers.get("If-None-Match", ""):
        raise NotModifiedError(tag, _CACHE_CONTROL)
    response.headers["ETag"] = tag
    response.headers["Cache-Control"] = _CACHE_CONTROL
