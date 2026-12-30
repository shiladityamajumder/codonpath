from collections.abc import Callable

import httpx2 as httpx
import pytest

from app.core.config import Settings
from app.core.errors import NotFoundError, SourceTimeoutError, SourceUnavailableError
from app.providers import http
from app.providers.http import SourceClient


@pytest.fixture
def waits(monkeypatch: pytest.MonkeyPatch) -> list[float]:
    """Records how long the client would have waited, without waiting."""
    recorded: list[float] = []

    async def record(seconds: float) -> None:
        recorded.append(seconds)

    monkeypatch.setattr(http.asyncio, "sleep", record)
    return recorded


def build(settings: Settings, handler: Callable[[httpx.Request], httpx.Response]) -> SourceClient:
    return SourceClient(
        "Ensembl", httpx.AsyncClient(transport=httpx.MockTransport(handler)), settings
    )


async def test_retries_a_temporary_failure(settings: Settings, waits: list[float]):
    answers = iter([httpx.Response(503), httpx.Response(200, json={"ok": True})])
    client = build(settings, lambda _: next(answers))

    assert await client.get_json("https://example.test") == {"ok": True}
    assert waits == [0.5]


async def test_waits_as_long_as_the_source_asks(settings: Settings, waits: list[float]):
    answers = iter(
        [httpx.Response(429, headers={"Retry-After": "3"}), httpx.Response(200, json={})]
    )
    await build(settings, lambda _: next(answers)).get_json("https://example.test")

    assert waits == [3.0]


async def test_gives_up_after_the_allowed_attempts(settings: Settings, waits: list[float]):
    with pytest.raises(SourceUnavailableError):
        await build(settings, lambda _: httpx.Response(500)).get_json("https://example.test")

    assert len(waits) == settings.source_max_retries


async def test_does_not_retry_a_missing_record(settings: Settings, waits: list[float]):
    with pytest.raises(NotFoundError):
        await build(settings, lambda _: httpx.Response(404)).get_json("https://example.test")

    assert waits == []


@pytest.mark.usefixtures("waits")
async def test_reports_a_timeout(settings: Settings):
    def time_out(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow", request=request)

    with pytest.raises(SourceTimeoutError):
        await build(settings, time_out).get_json("https://example.test")


async def test_reports_an_unreadable_answer(settings: Settings):
    with pytest.raises(SourceUnavailableError):
        await build(settings, lambda _: httpx.Response(200, text="<html>")).get_json(
            "https://example.test"
        )
