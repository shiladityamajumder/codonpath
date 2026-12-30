"""Builds the FastAPI application. No business logic lives here."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import Settings, get_settings
from app.core.errors import Problem, register_error_handlers
from app.core.logging import configure_logging
from app.core.middleware import RequestContextMiddleware
from app.db.redis import create_redis
from app.db.session import create_engine, create_session_factory
from app.modules.health.router import router as health_router
from app.modules.search.router import router as search_router


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Open the shared database and cache connections, and close them on shutdown."""
    settings: Settings = app.state.settings
    engine = create_engine(settings)
    redis = create_redis(settings)
    app.state.engine = engine
    app.state.session_factory = create_session_factory(engine)
    app.state.redis = redis
    try:
        yield
    finally:
        await redis.aclose()
        await engine.dispose()


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    configure_logging(settings)

    app = FastAPI(
        title="Codonpath API",
        version="0.1.0",
        description="Follow a DNA variant from gene to protein. Educational use only.",
        lifespan=lifespan,
    )
    app.state.settings = settings

    # The last middleware added runs first, so every response gets a request ID, CORS included.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET"],
        expose_headers=["X-Request-ID"],
    )
    app.add_middleware(RequestContextMiddleware)
    register_error_handlers(app)

    api_v1 = APIRouter(prefix="/api/v1", responses={422: {"model": Problem}})
    api_v1.include_router(search_router)

    app.include_router(health_router)
    app.include_router(api_v1)
    return app
