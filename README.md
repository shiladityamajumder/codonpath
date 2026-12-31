# Codonpath

**See what one DNA letter can change.** Search a human genetic variant and follow it from DNA to
protein to 3D structure, using real, sourced data.

> Codonpath is for learning and research. It does not give medical advice.

**Status:** the database holds 4.6 million real variants, and the API answers questions about them. The website shows them, six guides explain well-known ones in `/learn`, and `/explore` lets people browse by disease or chromosome. See the
[project plan](PROJECT_PLAN.md).

## Start it

You need Docker, [uv](https://docs.astral.sh/uv/), Node.js 24.15 or later, and PowerShell 7.

```powershell
pwsh scripts/dev.ps1
```

- Website: http://localhost:3000
- API docs: http://127.0.0.1:8000/docs

Then load the data. The sample is enough for a first look:

```powershell
cd backend
uv run python -m loader run --sample
```

## What is where

| Folder | Contents |
|---|---|
| [`backend/`](backend/README.md) | FastAPI service, data loader, database migrations |
| [`frontend/`](frontend/README.md) | Next.js website |
| [`research/notebooks/`](research/notebooks/README.md) | 27 notebooks behind the science |
| `docs/` | [Database guide](docs/DATABASE.md), [scientific limits](docs/SCIENTIFIC_LIMITS.md) |
| `scripts/` | Commands for local work |
| `.github/workflows/` | Checks that run on every pull request |

## License

MIT. The scientific data keeps the license of its source.
