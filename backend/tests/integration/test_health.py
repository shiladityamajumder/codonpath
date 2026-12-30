"""Needs the containers: docker compose up -d"""

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import create_app

pytestmark = pytest.mark.integration


def test_ready_with_real_database_and_cache():
    with TestClient(create_app(get_settings())) as client:
        response = client.get("/health/ready")

    assert response.status_code == 200
    assert response.json() == {"ready": True, "database": "ok", "cache": "ok"}
