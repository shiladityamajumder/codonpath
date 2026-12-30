"""Writes the API description to a file. The frontend generates its types from it."""

import json
import sys
from pathlib import Path

from app.core.config import Settings
from app.main import create_app

# Nothing connects to these addresses: we only describe the API, we do not start it.
settings = Settings.model_validate(
    {"database_url": "postgresql+asyncpg://localhost/none", "redis_url": "redis://localhost"}
)
Path(sys.argv[1]).write_text(json.dumps(create_app(settings).openapi()), encoding="utf-8")
