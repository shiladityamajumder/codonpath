"""A real, separate PostgreSQL database for tests. Needs: docker compose up -d"""

import asyncio
import os
import subprocess
import sys
from collections.abc import AsyncIterator

import asyncpg
import pytest
from sqlalchemy.engine import URL, make_url
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.core.config import get_settings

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


async def _recreate(server: URL) -> None:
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


@pytest.fixture(scope="session")
def database_url() -> URL:
    """An empty database with every migration applied. The normal database is never touched."""
    server = make_url(str(get_settings().database_url))
    asyncio.run(_recreate(server))
    url = server.set(database=TEST_DATABASE)
    migrate(url, "upgrade", "head")
    return url


@pytest.fixture
async def session(database_url: URL) -> AsyncIterator[AsyncSession]:
    """A session whose changes are undone after each test."""
    engine = create_async_engine(database_url)
    async with engine.connect() as connection:
        transaction = await connection.begin()
        async with AsyncSession(
            bind=connection, expire_on_commit=False, join_transaction_mode="create_savepoint"
        ) as test_session:
            yield test_session
        await transaction.rollback()
    await engine.dispose()
