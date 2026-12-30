"""The commands: `run` loads data, `status` shows what is loaded, `check` tests it."""

import time
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from dataclasses import replace
from typing import Annotated

import httpx2 as httpx
import typer

from app.core.config import get_settings
from app.modules.sources.models import Source
from loader import database, reference_variants, releases
from loader.database import Connection
from loader.downloads import DATA_FOLDER, DownloadError, new_client
from loader.releases import Candidate, CheckFailedError, Release, Report
from loader.sources import alphafold, clinvar, hgnc, mane, uniprot

# A few well-known genes, so that nobody needs the full data to write code.
SAMPLE_GENES = ("BRAF", "BRCA1", "CFTR", "EGFR", "HBB", "TP53")

# In loading order. Each source is linked to the ones listed after it.
_BUILT_FROM: dict[Source, tuple[Source, ...]] = {
    Source.HGNC: (),
    Source.MANE: (Source.HGNC,),
    Source.UNIPROT: (Source.HGNC, Source.MANE),
    Source.ALPHAFOLD: (Source.UNIPROT,),
    Source.CLINVAR: (Source.MANE,),
}

# What a source offers: the newest version, and how to load it.
type Offer = tuple[Candidate, Callable[[Release], Report]]

app = typer.Typer(add_completion=False, no_args_is_help=True, help="Load scientific data.")


@app.command()
def run(
    source: Annotated[str, typer.Argument(help="all, or: " + ", ".join(_BUILT_FROM))] = "all",
    sample: Annotated[
        bool, typer.Option(help="Only variants and structures of six well-known genes.")
    ] = False,
    force: Annotated[bool, typer.Option(help="Load again, even if nothing is new.")] = False,
) -> None:
    """Download, check and publish the newest version of one source, or of all."""
    if source != "all" and source not in list(_BUILT_FROM):
        raise typer.BadParameter(f"Choose all, or one of: {', '.join(_BUILT_FROM)}.")
    if sample and get_settings().environment == "production":
        raise typer.BadParameter("The sample would replace the full data on the live site.")
    chosen = list(_BUILT_FROM) if source == "all" else [Source(source)]
    with _plain_errors(), new_client() as client, database.connect() as connection:
        database.take_lock(connection)
        for name in chosen:
            _run_source(connection, client, name, sample=sample, force=force)


@app.command()
def status() -> None:
    """Show which version of each source is in use."""
    with database.connect() as connection:
        rows = connection.execute(
            "SELECT source, version, status, row_count, loaded_at FROM data_release ORDER BY id"
        ).fetchall()
    for name, version, state, count, loaded_at in rows:
        rows_text = f"{count:,} rows" if count else "no rows"
        when = f"{loaded_at:%Y-%m-%d %H:%M}" if loaded_at else "never"
        typer.echo(f"{name:<10} {version:<28} {state:<8} {rows_text:<16} {when}")


@app.command()
def check() -> None:
    """Test the data in use against a list of well-known variants."""
    with database.connect() as connection:
        wrong = reference_variants.check(connection, schema="public")
    for problem in wrong:
        typer.echo(problem, err=True)
    count = len(reference_variants.REFERENCE_VARIANTS)
    if wrong:
        raise typer.Exit(1)
    typer.echo(f"All {count} reference variants are correct.")


def _run_source(
    connection: Connection, client: httpx.Client, source: Source, *, sample: bool, force: bool
) -> None:
    started = time.monotonic()
    built_from = _versions_needed(connection, source)
    candidate, load = _find(connection, client, source, built_from, sample=sample)
    if not force and releases.is_up_to_date(connection, candidate, built_from):
        typer.echo(f"{source}: {candidate.version} is already loaded")
        return
    typer.echo(f"{source}: loading {candidate.version} ...")
    release = releases.begin(connection, candidate, built_from, sample=sample)
    try:
        report = load(release)
    except BaseException as error:
        releases.mark_failed(release, str(error) or type(error).__name__)
        raise
    skipped = f", {report.skipped.total():,} skipped" if report.skipped.total() else ""
    seconds = time.monotonic() - started
    typer.echo(f"{source}: {report.loaded:,} loaded{skipped} in {seconds:.0f} s")


def _versions_needed(connection: Connection, source: Source) -> dict[str, str]:
    versions = {}
    for needed in _BUILT_FROM[source]:
        version = releases.current_version(connection, needed)
        if version is None:
            raise CheckFailedError(f"Load {needed} first: {source} is linked to it.")
        versions[str(needed)] = version
    return versions


def _find(
    connection: Connection,
    client: httpx.Client,
    source: Source,
    built_from: dict[str, str],
    *,
    sample: bool,
) -> Offer:
    folder = DATA_FOLDER / source
    match source:
        case Source.HGNC:
            candidate, files = hgnc.find(client, folder)
            return candidate, lambda release: hgnc.load(release, files)
        case Source.MANE:
            candidate, files = mane.find(client, folder)
            return candidate, lambda release: mane.load(release, files)
        case Source.UNIPROT:
            candidate, files = uniprot.find(client, folder)
            return candidate, lambda release: uniprot.load(release, files)
        case Source.ALPHAFOLD:
            return _find_structures(connection, client, built_from["uniprot"], sample=sample)
        case Source.CLINVAR:
            candidate, files = clinvar.find(client, folder)
            genes = SAMPLE_GENES if sample else None
            if sample:
                candidate = replace(candidate, version=candidate.version + "-sample")
            return candidate, lambda release: clinvar.load(release, files, genes)


def _find_structures(
    connection: Connection, client: httpx.Client, uniprot_version: str, *, sample: bool
) -> Offer:
    sequences = alphafold.find_accessions(connection, SAMPLE_GENES if sample else None)
    cache = DATA_FOLDER / "alphafold" / f"models_for_uniprot_{uniprot_version}.jsonl"
    models = dict(alphafold.look_up_models(client, list(sequences), cache))
    candidate = alphafold.candidate(models, uniprot_version, sample=sample)
    return candidate, lambda release: alphafold.load(release, models, sequences)


@contextmanager
def _plain_errors() -> Iterator[None]:
    """Expected problems end with one clear line instead of a stack trace."""
    try:
        yield
    except (CheckFailedError, DownloadError, database.LoaderBusyError, httpx.HTTPError) as error:
        typer.echo(f"Stopped: {error}", err=True)
        raise typer.Exit(1) from error
