"""Health endpoints."""

import asyncio
from typing import Literal

import structlog
from fastapi import APIRouter, Request, Response
from redis.asyncio import Redis
from redis.exceptions import RedisError
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.schemas import APIModel

logger = structlog.get_logger(__name__)
router = APIRouter(prefix="/health", tags=["Health"])

CheckResult = Literal["ok", "unavailable"]


class Liveness(APIModel):
    status: Literal["alive"] = "alive"


class Readiness(APIModel):
    ready: bool
    database: CheckResult
    cache: CheckResult


async def _check_database(engine: AsyncEngine) -> CheckResult:
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
    except (SQLAlchemyError, OSError, TimeoutError) as error:
        logger.warning("database_unavailable", error=type(error).__name__)
        return "unavailable"
    return "ok"


async def _check_cache(redis: Redis) -> CheckResult:
    try:
        await redis.ping()
    except (RedisError, OSError, TimeoutError) as error:
        logger.warning("cache_unavailable", error=type(error).__name__)
        return "unavailable"
    return "ok"


@router.get("/live")
async def live() -> Liveness:
    """The process is running."""
    return Liveness()


@router.get("/ready", responses={503: {"model": Readiness}})
async def ready(request: Request, response: Response) -> Readiness:
    """The API can serve traffic. It needs the database; without the cache it is only slower."""
    state = request.app.state
    database, cache = await asyncio.gather(_check_database(state.engine), _check_cache(state.redis))
    is_ready = database == "ok"
    if not is_ready:
        response.status_code = 503
    return Readiness(ready=is_ready, database=database, cache=cache)
