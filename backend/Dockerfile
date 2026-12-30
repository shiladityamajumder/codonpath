FROM python:3.13-slim AS build
COPY --from=ghcr.io/astral-sh/uv:0.6 /uv /bin/uv
WORKDIR /srv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
COPY pyproject.toml uv.lock .python-version ./
RUN uv sync --frozen --no-dev

FROM python:3.13-slim
WORKDIR /srv
RUN useradd --system --no-create-home codonpath
COPY --from=build /srv/.venv .venv
COPY alembic.ini ./
COPY migrations migrations
COPY app app
COPY loader loader
ENV PATH="/srv/.venv/bin:$PATH" PYTHONUNBUFFERED=1
USER codonpath
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
    CMD ["python", "-c", "import urllib.request as r; r.urlopen('http://127.0.0.1:8000/health/live', timeout=3)"]
CMD ["uvicorn", "app.main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000"]
