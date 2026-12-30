import pytest
from sqlalchemy.engine import URL

from tests.integration.conftest import migrate

pytestmark = pytest.mark.integration


def test_migrations_match_the_models(database_url: URL):
    """Fails when someone changes a model and forgets the migration."""
    migrate(database_url, "check")


def test_migrations_can_be_undone_and_repeated(database_url: URL):
    migrate(database_url, "downgrade", "base")
    migrate(database_url, "upgrade", "head")
