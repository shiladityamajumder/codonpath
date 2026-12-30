"""One way to call public scientific services: same time limits, retries, pauses and errors."""

import asyncio
from http import HTTPStatus
from typing import Any

import httpx2 as httpx

from app.core.config import Settings
from app.core.errors import NotFoundError, SourceTimeoutError, SourceUnavailableError
from app.core.pause import Pause

_RETRYABLE = {
    HTTPStatus.TOO_MANY_REQUESTS,
    HTTPStatus.INTERNAL_SERVER_ERROR,
    HTTPStatus.BAD_GATEWAY,
    HTTPStatus.SERVICE_UNAVAILABLE,
    HTTPStatus.GATEWAY_TIMEOUT,
}
_MAX_WAIT_SECONDS = 5.0
_FAILURES_BEFORE_PAUSE = 3
_PAUSE_SECONDS = 30


class SourceClient:
    def __init__(self, source: str, client: httpx.AsyncClient, settings: Settings) -> None:
        self._source = source
        self._client = client
        self._attempts = settings.source_max_retries + 1
        self._timeout = settings.source_timeout_seconds
        self._pause = Pause(_FAILURES_BEFORE_PAUSE, _PAUSE_SECONDS)

    async def get_json(
        self,
        url: str,
        params: dict[str, str | int] | None = None,
        unknown: HTTPStatus = HTTPStatus.NOT_FOUND,
    ) -> Any:
        """`unknown` is the status this source uses for "we have no such record"."""
        if self._pause.active:
            raise SourceUnavailableError(f"{self._source} is not available right now.")
        try:
            answer = await self._ask(url, params or {}, unknown)
        except SourceUnavailableError:
            self._pause.record_failure()
            raise
        self._pause.record_success()
        if answer is None:
            raise NotFoundError(f"{self._source} has no record for this request.")
        return answer

    async def _ask(self, url: str, params: dict[str, str | int], unknown: HTTPStatus) -> Any:
        response = await self._get(url, params)
        if response.status_code == unknown:
            return None
        if not response.is_success:
            raise SourceUnavailableError(f"{self._source} is not available right now.")
        try:
            return response.json()
        except ValueError as error:
            raise SourceUnavailableError(f"{self._source} sent an unreadable answer.") from error

    async def _get(self, url: str, params: dict[str, str | int]) -> httpx.Response:
        for attempt in range(1, self._attempts + 1):
            is_last = attempt == self._attempts
            wait = 0.25 * 2**attempt
            try:
                response = await self._client.get(
                    url,
                    params=params,
                    headers={"Accept": "application/json"},
                    timeout=self._timeout,
                )
            except httpx.TimeoutException as error:
                if is_last:
                    raise SourceTimeoutError(f"{self._source} took too long to answer.") from error
            except httpx.TransportError as error:
                if is_last:
                    raise SourceUnavailableError(f"{self._source} could not be reached.") from error
            else:
                if is_last or response.status_code not in _RETRYABLE:
                    return response
                wait = _requested_wait(response) or wait
            await asyncio.sleep(min(wait, _MAX_WAIT_SECONDS))
        raise AssertionError("unreachable: the last attempt always returns or raises")


def _requested_wait(response: httpx.Response) -> float | None:
    """Seconds from the Retry-After header, which Ensembl sends when we go too fast."""
    try:
        return max(0.0, float(response.headers["Retry-After"]))
    except (KeyError, ValueError):
        return None
