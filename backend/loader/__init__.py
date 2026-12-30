"""Command-line data loader. Run `uv run python -m loader --help`.

Kept outside `app` so that a failed data load can never affect the running API. Every source follows
the same steps: download, verify, read, check, then publish in one transaction.
"""
