"""Short-term memory in Redis. Everything still works without it, only slower."""

from collections.abc import Awaitable, Callable

import structlog
from redis.asyncio import Redis
from redis.exceptions import RedisError

from app.core.pause import Pause

logger = structlog.get_logger(__name__)

_PAUSE_SECONDS = 10
_COUNT_SECONDS = 60


class Cache:
    def __init__(self, redis: Redis) -> None:
        self._redis = redis
        # Without this, every request would wait for the connection to time out.
        self._pause = Pause(limit=1, seconds=_PAUSE_SECONDS)

    async def get(self, key: str) -> str | None:
        found = await self._try(lambda: self._redis.get(key))
        return found.decode() if isinstance(found, bytes) else found

    async def set(self, key: str, value: str, seconds: int) -> None:
        await self._try(lambda: self._redis.set(key, value, ex=seconds))

    async def get_or_make(self, key: str, seconds: int, make: Callable[[], Awaitable[str]]) -> str:
        found = await self.get(key)
        if found is None:
            found = await make()
            await self.set(key, found, seconds)
        return found

    async def count_this_minute(self, key: str) -> int:
        """Add one to a counter that starts again every minute. Zero when Redis is down."""

        async def count() -> int:
            async with self._redis.pipeline() as pipeline:
                pipeline.incr(key)
                pipeline.expire(key, _COUNT_SECONDS, nx=True)
                number, _ = await pipeline.execute()
            return int(number)

        return await self._try(count) or 0

    async def _try[Result](self, action: Callable[[], Awaitable[Result]]) -> Result | None:
        if self._pause.active:
            return None
        try:
            result = await action()
        except (RedisError, OSError, TimeoutError) as error:
            self._pause.record_failure()
            logger.warning("cache_unavailable", error=type(error).__name__)
            return None
        self._pause.record_success()
        return result
