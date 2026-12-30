"""Behaviour shared by every endpoint."""

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_live_does_not_need_database_or_cache(client: TestClient):
    assert client.get("/health/live").json() == {"status": "alive"}


def test_ready_reports_503_when_the_database_is_down(client: TestClient):
    response = client.get("/health/ready")

    assert response.status_code == 503
    assert response.json() == {"ready": False, "database": "unavailable", "cache": "unavailable"}


def test_a_missing_database_is_explained(client: TestClient):
    response = client.get("/api/v1/genes/HBB")

    assert response.status_code == 503
    assert response.json()["code"] == "database_unavailable"


def test_unknown_route_uses_the_problem_format(client: TestClient):
    response = client.get("/nope")

    assert response.status_code == 404
    assert response.json()["code"] == "not_found"


def test_unexpected_errors_hide_internal_details(settings: Settings):
    app = create_app(settings)

    @app.get("/boom")
    async def boom() -> None:
        raise RuntimeError("secret connection string")

    with TestClient(app, raise_server_exceptions=False) as client:
        response = client.get("/boom")

    assert response.status_code == 500
    assert response.json()["code"] == "internal_error"
    assert response.json()["requestId"]
    assert "secret" not in response.text


def test_only_the_configured_website_may_call_the_api(client: TestClient):
    allowed = client.get("/health/live", headers={"Origin": "http://localhost:3000"})
    blocked = client.get("/health/live", headers={"Origin": "https://evil.example"})

    assert allowed.headers["access-control-allow-origin"] == "http://localhost:3000"
    assert "access-control-allow-origin" not in blocked.headers
