# Codonpath backend

FastAPI service that returns gene, variant and protein data.

## Run it

From the repository root, start the database and cache, then from this folder:

```bash
cp .env.example .env
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:create_app --factory --reload
```

API docs: http://localhost:8000/docs

## Check it

```bash
uv run ruff format --check . && uv run ruff check .
uv run mypy
uv run pytest -m "not integration"   # fast, needs nothing running
uv run pytest -m integration         # needs docker compose up -d
```

## Where things go

| Folder | Contents |
|---|---|
| `app/core` | Settings, logging, errors, middleware |
| `app/db` | Database and cache connections |
| `app/modules/<feature>` | `router` (HTTP) → `service` (rules) → `repository` (SQL), with `models` and `schemas` |
| `app/science` | Pure biology calculations, with no network or database access |
| `app/providers` | Clients for public scientific services |
| `loader` | Data loading, separate from the API |
| `migrations` | Database changes |

Each layer only calls the one to its right. Add a file when a feature needs it, not before.
