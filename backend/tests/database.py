"""A real, separate PostgreSQL database for tests. Needs: docker compose up -d"""

import os
import subprocess
import sys

import asyncpg
from sqlalchemy.engine import URL

TEST_DATABASE = "codonpath_test"


def migrate(url: URL, *command: str) -> None:
    """Run Alembic the way a deployment does: as its own process."""
    subprocess.run(  # noqa: S603 - fixed command, no outside input
        [sys.executable, "-m", "alembic", *command],
        env={**os.environ, "DATABASE_URL": url.render_as_string(hide_password=False)},
        check=True,
        capture_output=True,
        text=True,
    )


async def recreate(server: URL) -> None:
    connection = await asyncpg.connect(
        host=server.host,
        port=server.port,
        user=server.username,
        password=server.password,
        database=server.database,
    )
    try:
        await connection.execute(f"DROP DATABASE IF EXISTS {TEST_DATABASE} WITH (FORCE)")
        await connection.execute(f"CREATE DATABASE {TEST_DATABASE}")
    finally:
        await connection.close()
