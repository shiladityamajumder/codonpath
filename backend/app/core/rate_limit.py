"""Limits how many requests one visitor can make per minute."""

import time

from fastapi import Request
from starlette.types import ASGIApp, Receive, Scope, Send

from app.core.cache import Cache
from app.core.errors import TooManyRequestsError, problem_response


class RateLimitMiddleware:
    def __init__(self, app: ASGIApp, per_minute: int) -> None:
        self.app = app
        self._per_minute = per_minute

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or not scope["path"].startswith("/api/"):
            await self.app(scope, receive, send)
            return
        request = Request(scope)
        cache: Cache = request.app.state.cache
        visitor = request.client.host if request.client else "unknown"
        minute, second = divmod(int(time.time()), 60)
        count = await cache.count_this_minute(f"rate:{visitor}:{minute}")
        if count <= self._per_minute:
            await self.app(scope, receive, send)
            return
        response = problem_response(
            request, TooManyRequestsError("Too many requests. Please wait a minute and try again.")
        )
        response.headers["Retry-After"] = str(60 - second)
        await response(scope, receive, send)
