"""Builds the FastAPI application. No business logic lives here."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import httpx2 as httpx
from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.core.cache import Cache
from app.core.config import Settings, get_settings
from app.core.errors import Problem, register_error_handlers
from app.core.logging import configure_logging
from app.core.middleware import RequestContextMiddleware
from app.core.rate_limit import RateLimitMiddleware
from app.db.redis import create_redis
from app.db.session import create_engine, create_session_factory
from app.modules.conditions.router import router as conditions_router
from app.modules.explore.router import router as explore_router
from app.modules.genes.router import router as genes_router
from app.modules.health.router import router as health_router
from app.modules.proteins.router import router as proteins_router
from app.modules.search.router import router as search_router
from app.modules.sitemap.router import router as sitemap_router
from app.modules.sources.router import router as sources_router
from app.modules.sources.service import ReleaseMemory
from app.modules.variants.router import router as variants_router
from app.providers.ensembl import Ensembl


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Open the shared connections, and close them on shutdown."""
    settings: Settings = app.state.settings
    engine = create_engine(settings)
    redis = create_redis(settings)
    app.state.engine = engine
    app.state.session_factory = create_session_factory(engine)
    app.state.redis = redis
    app.state.cache = Cache(redis)
    app.state.releases = ReleaseMemory()
    client = httpx.AsyncClient()
    app.state.ensembl = Ensembl(client, app.state.cache, settings)
    try:
        yield
    finally:
        await client.aclose()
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
    # Level 4 is four times as fast as the default, and the result is hardly larger.
    app.add_middleware(GZipMiddleware, minimum_size=1000, compresslevel=4)
    app.add_middleware(
        RateLimitMiddleware,
        per_minute=settings.rate_limit_per_minute,
        website_per_minute=settings.website_rate_limit_per_minute,
        website_key=settings.website_key,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET"],
        expose_headers=["X-Request-ID"],
    )
    app.add_middleware(RequestContextMiddleware)
    register_error_handlers(app)

    api_v1 = APIRouter(
        prefix="/api/v1", responses={422: {"model": Problem}, 429: {"model": Problem}}
    )
    for router in (
        search_router,
        explore_router,
        genes_router,
        variants_router,
        proteins_router,
        conditions_router,
        sources_router,
        sitemap_router,
    ):
        api_v1.include_router(router)

    app.include_router(health_router)
    app.include_router(api_v1)
    return app
