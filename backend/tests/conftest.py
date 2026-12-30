import asyncio
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import URL, make_url

from app.core.config import Settings, get_settings
from app.main import create_app
from tests.database import TEST_DATABASE, migrate, recreate


@pytest.fixture
def settings() -> Settings:
    """Settings that ignore .env and point at ports where nothing is listening."""
    return Settings(
        _env_file=None,
        environment="test",
        database_url="postgresql+asyncpg://nobody:nothing@127.0.0.1:1/none",
        redis_url="redis://127.0.0.1:1/0",
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings), raise_server_exceptions=False) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def database_url() -> URL:
    """An empty database with every migration applied. The normal database is never touched."""
    server = make_url(str(get_settings().database_url))
    asyncio.run(recreate(server))
    url = server.set(database=TEST_DATABASE)
    migrate(url, "upgrade", "head")
    return url
