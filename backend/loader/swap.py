"""Rebuilds large tables next to the live ones, then swaps them in an instant.

Changing millions of rows in place would take long and slow the site down. Instead we fill copies
in the schema `incoming`, without indexes, which is fast. The indexes and links are added at the
end, exactly as the migrations defined them.
"""

from collections.abc import Sequence
from concurrent.futures import ThreadPoolExecutor

from psycopg import sql

from loader.database import Connection, Cursor, connect

_SCHEMA = "incoming"
# Building an index needs much memory, so only a few at once.
_PARALLEL_BUILDS = 3


def create_copies(connection: Connection, tables: Sequence[str]) -> None:
    """Empty copies with the same columns and value rules. Leftovers of a failed run are removed."""
    connection.execute("DROP SCHEMA IF EXISTS incoming CASCADE")
    connection.execute("CREATE SCHEMA incoming")
    for table in tables:
        connection.execute(
            sql.SQL(
                "CREATE TABLE {} (LIKE {} INCLUDING DEFAULTS INCLUDING CONSTRAINTS"
                " INCLUDING GENERATED INCLUDING IDENTITY INCLUDING STORAGE)"
            ).format(sql.Identifier(_SCHEMA, table), sql.Identifier("public", table))
        )


def add_indexes_and_links(connection: Connection, url: str, tables: Sequence[str]) -> None:
    names = list(tables)
    keys = connection.execute(
        "SELECT conrelid::regclass::text, conname, pg_get_constraintdef(oid) FROM pg_constraint"
        " WHERE conrelid = ANY(%s::regclass[]) AND contype IN ('p', 'u')",
        [names],
    ).fetchall()
    indexes = connection.execute(
        "SELECT indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename = ANY(%s)"
        " AND indexname NOT IN (SELECT conname FROM pg_constraint)",
        [names],
    ).fetchall()
    _run_all(
        url,
        [_add_constraint(*key) for key in keys]
        + [definition.replace(" ON public.", " ON incoming.", 1) for (definition,) in indexes],
    )
    links = connection.execute(
        "SELECT conrelid::regclass::text, conname, pg_get_constraintdef(oid) FROM pg_constraint"
        " WHERE conrelid = ANY(%s::regclass[]) AND contype = 'f'",
        [names],
    ).fetchall()
    # One after the other: two links to the same table would wait for each other's lock.
    _run_all(url, [_add_constraint(*link) for link in links], parallel=1)
    # Statistics make the first queries after the swap as fast as later ones.
    _run_all(url, [f"VACUUM (ANALYZE) incoming.{table}" for table in names])


def _add_constraint(table: str, name: str, definition: str) -> str:
    return f"ALTER TABLE incoming.{table} ADD CONSTRAINT {name} {definition}"


def _run_all(url: str, commands: list[str], parallel: int = _PARALLEL_BUILDS) -> None:
    """The commands come from PostgreSQL's own catalog, never from outside input."""

    def run(command: str) -> None:
        with connect(url) as connection:
            # Links to tables that are being rebuilt must find the copy, not the live table.
            connection.execute("SET search_path = incoming, public")
            connection.execute("SET maintenance_work_mem = '256MB'")
            connection.execute(command.encode())

    with ThreadPoolExecutor(parallel) as pool:
        list(pool.map(run, commands))


def swap_in(cursor: Cursor, tables: Sequence[str]) -> None:
    """Replace the live tables. Runs in the caller's transaction, so nobody sees a gap."""
    live = sql.SQL(", ").join(sql.Identifier("public", table) for table in tables)
    cursor.execute(sql.SQL("DROP TABLE {}").format(live))
    for table in tables:
        cursor.execute(
            sql.SQL("ALTER TABLE {} SET SCHEMA public").format(sql.Identifier(_SCHEMA, table))
        )
    cursor.execute("DROP SCHEMA incoming")
