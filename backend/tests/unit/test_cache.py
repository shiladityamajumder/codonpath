"""Redis is a help, never a requirement."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from redis.exceptions import ConnectionError as RedisConnectionError

from app.core.cache import Cache
from app.core.pause import Pause
from app.core.rate_limit import RateLimitMiddleware


class BrokenRedis:
    def __init__(self) -> None:
        self.calls = 0

    async def get(self, key: str) -> str:
        self.calls += 1
        raise RedisConnectionError

    async def set(self, key: str, value: str, ex: int) -> None:
        raise AssertionError("must not be called during the pause")


async def make() -> str:
    return "made"


async def test_works_without_redis_and_stops_asking_for_a_while():
    redis = BrokenRedis()
    cache = Cache(redis)  # type: ignore[arg-type]

    assert await cache.get_or_make("key", 60, make) == "made"
    assert await cache.get_or_make("key", 60, make) == "made"
    assert await cache.count_this_minute("key") == 0
    assert redis.calls == 1


def test_a_pause_starts_after_enough_failures_and_ends(monkeypatch: pytest.MonkeyPatch):
    now = 100.0
    monkeypatch.setattr("app.core.pause.time.monotonic", lambda: now)
    pause = Pause(limit=2, seconds=30)

    pause.record_failure()
    pause.record_success()
    pause.record_failure()
    assert not pause.active
    pause.record_failure()
    assert pause.active
    now = 131.0
    assert not pause.active


class CountingCache:
    def __init__(self) -> None:
        self.count = 0

    async def count_this_minute(self, key: str) -> int:
        self.count += 1
        return self.count


def test_too_many_requests_are_refused():
    app = FastAPI()
    app.state.cache = CountingCache()
    app.add_middleware(RateLimitMiddleware, per_minute=2)

    @app.get("/{path:path}")
    async def anything() -> str:
        return "ok"

    client = TestClient(app)
    statuses = [client.get("/api/v1/genes").status_code for _ in range(3)]
    refused = client.get("/api/v1/genes")

    assert statuses == [200, 200, 429]
    assert refused.json()["code"] == "too_many_requests"
    assert 1 <= int(refused.headers["retry-after"]) <= 60
    assert client.get("/health/live").status_code == 200
