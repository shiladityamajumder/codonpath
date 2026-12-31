"""Application settings, read from environment variables or a local .env file."""

from functools import lru_cache
from typing import Literal
from uuid import uuid4

from pydantic import Field, PostgresDsn, RedisDsn, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", frozen=True)

    environment: Literal["development", "test", "production"] = "development"
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    cors_origins: list[str] = ["http://localhost:3000"]

    # No defaults: a deployment that forgets these should fail at startup, not at the first query.
    database_url: PostgresDsn
    redis_url: RedisDsn
    database_pool_size: int = Field(default=10, ge=1, le=50)

    rate_limit_per_minute: int = Field(default=300, ge=1)
    # A secret shared with the website's server, which loads pages for all visitors.
    website_key: SecretStr | None = Field(default=None, min_length=32)
    website_rate_limit_per_minute: int = Field(default=3000, ge=1)
    # Set it to the Git commit when deploying. Browsers keep answers until it or the data changes.
    build_id: str = Field(default_factory=lambda: uuid4().hex)

    source_timeout_seconds: float = Field(default=15, gt=0, le=60)
    source_max_retries: int = Field(default=2, ge=0, le=5)


@lru_cache
def get_settings() -> Settings:
    return Settings()
