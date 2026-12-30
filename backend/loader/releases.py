"""Records which version of each source is loaded, and switches to a new one safely."""

from collections import Counter
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import date
from typing import Any

from psycopg.types.json import Jsonb

from loader.database import Connection, Cursor, value

# If a new version has fewer rows than this share of the last one, something is probably wrong.
_SMALLEST_SHARE_OF_LAST_RELEASE = 0.9


class CheckFailedError(Exception):
    """The new data looks wrong, so the previous data stays in place."""


@dataclass(frozen=True, slots=True)
class Candidate:
    """A version of a source that could be loaded."""

    source: str
    version: str
    file_url: str
    checksum: str | None
    released_on: date | None


@dataclass(slots=True)
class Report:
    """What happened during a load. Stored with the release and shown on the Sources page."""

    loaded: int = 0
    skipped: Counter[str] = field(default_factory=Counter)
    checks: dict[str, Any] = field(default_factory=dict)

    def require(self, name: str, passed: bool, detail: Any) -> None:
        self.checks[name] = detail
        if not passed:
            raise CheckFailedError(f"{name}: {detail}")


@dataclass(frozen=True, slots=True)
class Release:
    """A load in progress."""

    connection: Connection
    id: int
    candidate: Candidate
    # The versions of other sources this one was linked to.
    built_from: dict[str, str]
    sample: bool = False

    @contextmanager
    def publish(self, report: Report) -> Iterator[Cursor]:
        """One transaction that changes the data and makes this release the current one.

        If anything inside fails, PostgreSQL undoes all of it and visitors keep the old data.
        """
        with self.connection.transaction(), self.connection.cursor() as cursor:
            yield cursor
            _check_size(cursor, self, report)
            cursor.execute(
                "UPDATE data_release SET status = 'retired'"
                " WHERE source = %s AND status = 'current' AND id <> %s",
                [self.candidate.source, self.id],
            )
            cursor.execute(
                "UPDATE data_release SET status = 'current', loaded_at = now(), row_count = %s,"
                " report = %s WHERE id = %s",
                [report.loaded, Jsonb(_as_json(report, self.built_from)), self.id],
            )


def current_version(connection: Connection, source: str) -> str | None:
    version: str | None = value(
        connection.cursor(),
        "SELECT version FROM data_release WHERE source = %s AND status = 'current'",
        [source],
    )
    return version


def is_up_to_date(connection: Connection, candidate: Candidate, built_from: dict[str, str]) -> bool:
    """Same version, linked to the same versions of the sources it depends on."""
    return bool(
        value(
            connection.cursor(),
            "SELECT report -> 'built_from' = %s FROM data_release"
            " WHERE source = %s AND version = %s AND status = 'current'",
            [Jsonb(built_from), candidate.source, candidate.version],
        )
    )


def begin(
    connection: Connection, candidate: Candidate, built_from: dict[str, str], *, sample: bool
) -> Release:
    """Record that a load started. Loading the current version again leaves it current."""
    release_id = value(
        connection.cursor(),
        "INSERT INTO data_release (source, version, status, file_url, checksum, released_on)"
        " VALUES (%s, %s, 'loading', %s, %s, %s)"
        " ON CONFLICT (source, version) DO UPDATE SET"
        " status = CASE WHEN data_release.status = 'current' THEN 'current' ELSE 'loading' END,"
        " file_url = excluded.file_url, checksum = excluded.checksum,"
        " released_on = excluded.released_on"
        " RETURNING id",
        [
            candidate.source,
            candidate.version,
            candidate.file_url,
            candidate.checksum,
            candidate.released_on,
        ],
    )
    return Release(connection, release_id, candidate, built_from, sample)


def mark_failed(release: Release, reason: str) -> None:
    release.connection.execute(
        "UPDATE data_release SET status = 'failed', report = %s"
        " WHERE id = %s AND status = 'loading'",
        [Jsonb({"failed": reason}), release.id],
    )


def _check_size(cursor: Cursor, release: Release, report: Report) -> None:
    if release.sample:
        return
    previous = value(
        cursor,
        "SELECT row_count FROM data_release"
        " WHERE source = %s AND status = 'current' AND version NOT LIKE '%%-sample'",
        [release.candidate.source],
    )
    smallest = int((previous or 0) * _SMALLEST_SHARE_OF_LAST_RELEASE)
    report.require(
        "enough_rows",
        report.loaded > 0 and report.loaded >= smallest,
        {"loaded": report.loaded, "previous": previous},
    )


def _as_json(report: Report, built_from: dict[str, str]) -> dict[str, Any]:
    return {
        "built_from": built_from,
        "skipped": dict(report.skipped.most_common()),
        "checks": report.checks,
    }
