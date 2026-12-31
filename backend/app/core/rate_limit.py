"""Limits how many requests one visitor can make per minute."""

import time
from secrets import compare_digest

from fastapi import Request
from pydantic import SecretStr
from starlette.types import ASGIApp, Receive, Scope, Send

from app.core.cache import Cache
from app.core.errors import TooManyRequestsError, problem_response

WEBSITE_KEY_HEADER = "X-Website-Key"


class RateLimitMiddleware:
    """
    Visitors are told apart by their address. Our website loads pages for everybody from one
    address, so it proves who it is with a key and has a higher limit of its own.
    """

    def __init__(
        self,
        app: ASGIApp,
        per_minute: int,
        website_per_minute: int,
        website_key: SecretStr | None = None,
    ) -> None:
        self.app = app
        self._per_minute = per_minute
        self._website_per_minute = website_per_minute
        self._website_key = website_key.get_secret_value().encode() if website_key else None

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or not scope["path"].startswith("/api/"):
            await self.app(scope, receive, send)
            return
        request = Request(scope)
        cache: Cache = request.app.state.cache
        visitor, limit = self._visitor_and_limit(request)
        minute, second = divmod(int(time.time()), 60)
        count = await cache.count_this_minute(f"rate:{visitor}:{minute}")
        if count <= limit:
            await self.app(scope, receive, send)
            return
        response = problem_response(
            request, TooManyRequestsError("Too many requests. Please wait a minute and try again.")
        )
        response.headers["Retry-After"] = str(60 - second)
        await response(scope, receive, send)

    def _visitor_and_limit(self, request: Request) -> tuple[str, int]:
        given = request.headers.get(WEBSITE_KEY_HEADER, "").encode()
        if self._website_key and compare_digest(given, self._website_key):
            return "website", self._website_per_minute
        return request.client.host if request.client else "unknown", self._per_minute
