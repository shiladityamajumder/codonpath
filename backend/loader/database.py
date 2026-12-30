"""Fast loading into PostgreSQL."""

from collections.abc import Iterable, Sequence
from typing import Any, LiteralString

import psycopg
import psycopg.conninfo
from psycopg import sql

from app.core.config import get_settings

type Connection = psycopg.Connection[tuple[Any, ...]]
type Cursor = psycopg.Cursor[tuple[Any, ...]]

# Any fixed number works, as long as every loader uses the same one.
_LOCK_NUMBER = 7_266_728


class LoaderBusyError(Exception):
    """Another load is running against the same database."""


def connect(url: str | None = None) -> Connection:
    """The API talks to PostgreSQL through asyncpg, the loader through psycopg."""
    address = url or str(get_settings().database_url)
    return psycopg.connect(address.replace("+asyncpg", ""), autocommit=True)


def connection_url(connection: Connection) -> str:
    """The address of an open connection, so that worker processes can open their own."""
    information = connection.info
    return psycopg.conninfo.make_conninfo(
        information.dsn, password=information.password, application_name="codonpath-loader"
    )


def take_lock(connection: Connection) -> None:
    """Prevent two loads at once. PostgreSQL releases the lock when the connection closes."""
    if not value(connection.cursor(), "SELECT pg_try_advisory_lock(%s)", [_LOCK_NUMBER]):
        raise LoaderBusyError("Another data load is already running.")


def value(cursor: Cursor, query: LiteralString, parameters: Sequence[Any] = ()) -> Any:
    """The first column of the first row."""
    row = cursor.execute(query, parameters or None).fetchone()
    return row[0] if row else None


def copy_rows(
    cursor: Cursor, table: str, columns: Sequence[str], rows: Iterable[Sequence[Any]]
) -> int:
    """Insert many rows with COPY, which is far faster than INSERT. Returns how many."""
    count = 0
    command = sql.SQL("COPY {} ({}) FROM STDIN").format(
        sql.Identifier(*table.split(".")), sql.SQL(", ").join(map(sql.Identifier, columns))
    )
    with cursor.copy(command) as copy:
        for row in rows:
            copy.write_row(row)
            count += 1
    return count


def stage(cursor: Cursor, name: str, columns: dict[str, str], rows: Iterable[Sequence[Any]]) -> int:
    """Fill a temporary table that disappears at the end of the transaction."""
    definitions = sql.SQL(", ").join(
        sql.SQL("{} {}").format(sql.Identifier(column), sql.SQL(kind))
        for column, kind in columns.items()
    )
    cursor.execute(
        sql.SQL("CREATE TEMP TABLE {} ({}) ON COMMIT DROP").format(
            sql.Identifier(name), definitions
        )
    )
    count = copy_rows(cursor, name, list(columns), rows)
    cursor.execute(sql.SQL("ANALYZE {}").format(sql.Identifier(name)))
    return count
