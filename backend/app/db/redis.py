"""Redis client, used for short-term caching and rate limits."""

from redis.asyncio import Redis

from app.core.config import Settings


def create_redis(settings: Settings) -> Redis:
    return Redis.from_url(
        str(settings.redis_url),
        decode_responses=True,
        # The cache exists to save time, so never wait long for it.
        socket_timeout=0.5,
        socket_connect_timeout=0.5,
    )
