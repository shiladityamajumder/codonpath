"""Predicted 3D structures from the AlphaFold database.

We store where the files are and how confident the prediction is. The files stay at AlphaFold.
"""

import json
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

import httpx2 as httpx

from loader.database import Connection, stage
from loader.downloads import with_retries
from loader.releases import Candidate, Release, Report

_URL = "https://alphafold.ebi.ac.uk/api/prediction/"
# Polite to a free public service. All proteins take about 20 minutes, once per UniProt release.
_PARALLEL_LOOKUPS = 8
_KEPT_FIELDS = (
    "modelEntityId",
    "latestVersion",
    "globalMetricValue",
    "sequenceStart",
    "sequenceEnd",
    "sequence",
    "bcifUrl",
    "plddtDocUrl",
    "paeDocUrl",
)

type Lookup = dict[str, Any]


def look_up_models(
    client: httpx.Client, accessions: list[str], cache: Path
) -> Iterator[tuple[str, Lookup | None]]:
    """The model of each protein, or None when AlphaFold has none.

    Every answer is written to the cache at once, so an interrupted run continues where it stopped.
    """
    known = _read_cache(cache)
    missing = [accession for accession in accessions if accession not in known]
    cache.parent.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(_PARALLEL_LOOKUPS) as pool, cache.open("a", encoding="utf-8") as file:
        answers = pool.map(lambda accession: _look_up(client, accession), missing)
        for accession, model in zip(missing, answers, strict=True):
            file.write(json.dumps({"accession": accession, "model": model}) + "\n")
            file.flush()
            known[accession] = model
    for accession in accessions:
        yield accession, known[accession]


def _read_cache(cache: Path) -> dict[str, Lookup | None]:
    if not cache.exists():
        return {}
    text = cache.read_text(encoding="utf-8")
    complete = text[: text.rfind("\n") + 1]
    if complete != text:
        # The run stopped in the middle of a line. Remove it, so the next answer starts cleanly.
        cache.write_text(complete, encoding="utf-8", newline="\n")
    answers = map(json.loads, complete.splitlines())
    return {answer["accession"]: answer["model"] for answer in answers}


def _look_up(client: httpx.Client, accession: str) -> Lookup | None:
    def ask() -> httpx.Response:
        response = client.get(_URL + accession)
        if response.status_code in (429, 502, 503, 504):
            raise httpx.ReadError(f"AlphaFold is busy ({response.status_code}).")
        return response

    response = with_retries(ask)
    if response.status_code == httpx.codes.NOT_FOUND:
        return None
    response.raise_for_status()
    # The answer also lists models of other versions of the protein. We want the main one.
    main = f"AF-{accession}-F1"
    for model in response.json():
        if model["modelEntityId"] == main:
            return {name: model.get(name) for name in _KEPT_FIELDS}
    return None


def find_accessions(connection: Connection, genes: tuple[str, ...] | None) -> dict[str, str]:
    """Accession and sequence of every protein that a reference transcript makes."""
    rows = connection.execute(
        "SELECT DISTINCT accession, sequence FROM protein"
        " JOIN protein_link ON protein_id = protein.id"
        " JOIN transcript ON transcript.id = transcript_id JOIN gene ON gene.id = gene_id"
        " WHERE %(genes)s::text[] IS NULL OR symbol = ANY(%(genes)s) ORDER BY accession",
        {"genes": list(genes) if genes else None},
    )
    return dict(rows.fetchall())


def candidate(models: dict[str, Lookup | None], uniprot_version: str, *, sample: bool) -> Candidate:
    versions = {model["latestVersion"] for model in models.values() if model}
    newest = max(versions, default=0)
    version = f"v{newest} for UniProt {uniprot_version}{'-sample' if sample else ''}"
    return Candidate("alphafold", version, _URL, None, None)


def load(release: Release, models: dict[str, Lookup | None], sequences: dict[str, str]) -> Report:
    report = Report()
    accepted = {}
    for accession, model in models.items():
        if model is None:
            report.skipped["no predicted structure"] += 1
        elif model["sequence"] != sequences[accession]:
            # A model of an older sequence could mark the wrong residue.
            report.skipped["structure is of another sequence"] += 1
        else:
            accepted[accession] = model
    report.loaded = len(accepted)
    with release.publish(report) as cursor:
        protein_ids = dict(cursor.execute("SELECT accession, id FROM protein").fetchall())
        stage(
            cursor,
            "staged_structure",
            {
                "protein_id": "integer",
                "model_id": "text",
                "model_version": "integer",
                "model_url": "text",
                "confidence_url": "text",
                "aligned_error_url": "text",
                "mean_confidence": "numeric",
                "start_position": "integer",
                "end_position": "integer",
            },
            (
                (
                    protein_ids[accession],
                    model["modelEntityId"],
                    model["latestVersion"],
                    model["bcifUrl"],
                    model["plddtDocUrl"],
                    model["paeDocUrl"],
                    model["globalMetricValue"],
                    model["sequenceStart"],
                    model["sequenceEnd"],
                )
                for accession, model in accepted.items()
            ),
        )
        cursor.execute(
            "DELETE FROM structure WHERE model_id NOT IN (SELECT model_id FROM staged_structure)"
        )
        cursor.execute(
            "INSERT INTO structure (protein_id, model_id, model_version, model_url,"
            " confidence_url, aligned_error_url, mean_confidence, start_position, end_position,"
            " release_id) SELECT *, %s FROM staged_structure"
            " ON CONFLICT (model_id) DO UPDATE SET protein_id = excluded.protein_id,"
            " model_version = excluded.model_version, model_url = excluded.model_url,"
            " confidence_url = excluded.confidence_url,"
            " aligned_error_url = excluded.aligned_error_url,"
            " mean_confidence = excluded.mean_confidence,"
            " start_position = excluded.start_position, end_position = excluded.end_position,"
            " release_id = excluded.release_id",
            [release.id],
        )
    return report
