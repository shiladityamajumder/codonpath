"""Redis is a help, never a requirement."""

from collections import Counter

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import SecretStr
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
        self.counts = Counter[str]()

    async def count_this_minute(self, key: str) -> int:
        visitor = key.split(":")[1]
        self.counts[visitor] += 1
        return self.counts[visitor]


WEBSITE_KEY = "k" * 32


def make_limited_client(website_key: str | None = WEBSITE_KEY) -> TestClient:
    app = FastAPI()
    app.state.cache = CountingCache()
    app.add_middleware(
        RateLimitMiddleware,
        per_minute=2,
        website_per_minute=4,
        website_key=SecretStr(website_key) if website_key else None,
    )

    @app.get("/{path:path}")
    async def anything() -> str:
        return "ok"

    return TestClient(app)


def ask(client: TestClient, times: int, key: str | None = None) -> list[int]:
    headers = {"X-Website-Key": key} if key is not None else {}
    return [client.get("/api/v1/genes", headers=headers).status_code for _ in range(times)]


def test_too_many_requests_are_refused():
    client = make_limited_client()
    statuses = ask(client, 3)
    refused = client.get("/api/v1/genes")

    assert statuses == [200, 200, 429]
    assert refused.json()["code"] == "too_many_requests"
    assert 1 <= int(refused.headers["retry-after"]) <= 60
    assert client.get("/health/live").status_code == 200


def test_the_website_has_a_higher_limit_of_its_own():
    client = make_limited_client()

    assert ask(client, 3) == [200, 200, 429]
    assert ask(client, 5, WEBSITE_KEY) == [200, 200, 200, 200, 429]


@pytest.mark.parametrize("key", ["", "wrong", "k" * 31, "é"])
def test_a_wrong_key_counts_as_an_ordinary_visitor(key: str):
    client = make_limited_client()

    statuses = [
        client.get("/api/v1/genes", headers={"X-Website-Key": key.encode()}).status_code
        for _ in range(3)
    ]

    assert statuses == [200, 200, 429]


@pytest.mark.parametrize("key", ["", WEBSITE_KEY])
def test_without_a_configured_key_nobody_is_the_website(key: str):
    assert ask(make_limited_client(website_key=None), 3, key) == [200, 200, 429]
