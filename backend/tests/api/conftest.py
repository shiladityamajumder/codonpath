"""The whole API on a real database, filled from real excerpts for HBB, HBD and ABO."""

from collections.abc import Iterator
from functools import partial

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import URL

from app.core.config import Settings
from app.main import create_app
from app.providers.ensembl import Allele
from loader import reference_variants
from loader.database import connect
from tests.loader.conftest import Loaders, empty_tables, make_source_file


class FakeEnsembl:
    """Answers from a list. Set `error` to act as if Ensembl is down."""

    def __init__(self) -> None:
        self.alleles: dict[int, list[Allele]] = {}
        self.error: Exception | None = None

    async def find_alleles(self, rsid: int) -> list[Allele]:
        if self.error:
            raise self.error
        return self.alleles.get(rsid, [])


@pytest.fixture(scope="package")
def loaded_url(
    database_url: URL,
    tmp_path_factory: pytest.TempPathFactory,
) -> Iterator[URL]:
    folder = tmp_path_factory.mktemp("sources")
    hbb = tuple(v for v in reference_variants.REFERENCE_VARIANTS if v.gene == "HBB")
    with (
        connect(database_url.render_as_string(hide_password=False)) as connection,
        pytest.MonkeyPatch.context() as patch,
    ):
        patch.setattr(reference_variants, "REFERENCE_VARIANTS", hbb)
        loaders = Loaders(connection, partial(make_source_file, folder))
        for load in (
            loaders.hgnc,
            loaders.mane,
            loaders.uniprot,
            loaders.alphafold,
            loaders.clinvar,
        ):
            load()
        yield database_url
        empty_tables(connection)


@pytest.fixture(scope="package")
def shared_api(loaded_url: URL) -> Iterator[TestClient]:
    """Redis is unreachable on purpose: everything has to work without it."""
    settings = Settings(
        _env_file=None,
        environment="test",
        database_url=loaded_url.render_as_string(hide_password=False),
        redis_url="redis://127.0.0.1:1/0",
    )
    app = create_app(settings)
    with TestClient(app, raise_server_exceptions=False) as client:
        client.base_url = client.base_url.join("/api/v1/")
        yield client


@pytest.fixture
def ensembl(shared_api: TestClient) -> FakeEnsembl:
    fake = FakeEnsembl()
    shared_api.app.state.ensembl = fake  # type: ignore[attr-defined]
    return fake


@pytest.fixture
def api(shared_api: TestClient, ensembl: FakeEnsembl) -> TestClient:
    """No test may reach the real Ensembl."""
    return shared_api
