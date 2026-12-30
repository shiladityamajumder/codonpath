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

API docs: http://localhost:8000/docs. Good first requests, once data is loaded:

- `/api/v1/search?q=HBB E6V`
- `/api/v1/variants/11-5227002-T-A`
- `/api/v1/genes/HBB/variant-map`

## Load the data

```bash
uv run python -m loader run --sample   # variants and structures of six genes, enough to write code
uv run python -m loader run            # everything
uv run python -m loader status         # what is loaded, and from when
uv run python -m loader check          # is the loaded data correct?
```

Files are kept in `data/` and only downloaded again when the source changes. The first full run also
looks up about 19,000 structures one by one, so it takes longer. Loading everything needs about 10 GB
of free disk space.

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
| `loader` | Data loading, separate from the API. `loader/sources` has one module per source |
| `migrations` | Database changes |

Each layer only calls the one to its right. Add a file when a feature needs it, not before.
