"""Reviewed human proteins from UniProt, and which transcript makes each of them."""

import gzip
import json
from collections import defaultdict
from collections.abc import Iterator
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Any

import httpx2 as httpx
from psycopg.types.json import Jsonb

from app.science.genetic_code import translate_coding_sequence
from loader.database import Cursor, copy_rows, stage
from loader.downloads import DownloadError, SourceFile, md5_of, with_retries
from loader.releases import Candidate, Release, Report

_URL = "https://rest.uniprot.org/uniprotkb"
_QUERY = "(organism_id:9606) AND (reviewed:true)"
_FEATURES = (
    "domain region act_site binding site dna_bind zn_fing motif transmem signal transit propep"
    " disulfid mod_res repeat coiled topo_dom"
)
_FIELDS = ",".join(
    (
        "accession,id,protein_name,cc_function,sequence,mass,xref_hgnc,xref_mane-select",
        *(f"ft_{name}" for name in _FEATURES.split()),
    )
)


@dataclass(frozen=True, slots=True)
class FeatureRecord:
    kind: str
    start: int | None
    end: int | None
    description: str | None
    evidence: list[dict[str, str]]


@dataclass(frozen=True, slots=True)
class ProteinRecord:
    accession: str
    entry_name: str
    name: str
    function_text: str | None
    sequence: str
    mass_da: int
    hgnc_ids: list[str]
    mane_transcripts: list[str]
    features: list[FeatureRecord] = field(default_factory=list)


def find(client: httpx.Client, folder: Path) -> tuple[Candidate, list[SourceFile]]:
    answer = client.get(
        f"{_URL}/search", params={"query": _QUERY, "fields": "accession", "size": 1}
    ).raise_for_status()
    version = answer.headers["X-UniProt-Release"]
    released_on = datetime.strptime(answer.headers["X-UniProt-Release-Date"], "%d-%B-%Y").date()
    path = folder / f"human_reviewed_{version}.json.gz"
    if not path.exists():
        folder.mkdir(parents=True, exist_ok=True)
        _download(client, path, expected=int(answer.headers["X-Total-Results"]))
    file = SourceFile(path, f"{_URL}/stream", md5_of(path), released_on)
    return Candidate("uniprot", version, file.url, file.checksum, released_on), [file]


def _download(client: httpx.Client, path: Path, expected: int) -> None:
    """UniProt publishes no checksum for a query, so we count the proteins instead."""
    partial = path.with_name(path.name + ".part")
    parameters = {"query": _QUERY, "fields": _FIELDS, "format": "json", "compressed": "true"}

    def download() -> None:
        with (
            client.stream("GET", f"{_URL}/stream", params=parameters) as response,
            partial.open("wb") as file,
        ):
            response.raise_for_status()
            for chunk in response.iter_raw():
                file.write(chunk)

    with_retries(download)
    found = sum(1 for _ in read_proteins(partial))
    if found != expected:
        raise DownloadError(f"UniProt sent {found} proteins instead of {expected}.")
    partial.replace(path)


def read_proteins(path: Path) -> Iterator[ProteinRecord]:
    with gzip.open(path, "rt", encoding="utf-8") as file:
        entries = json.load(file)["results"]
    for entry in entries:
        links = defaultdict(list)
        for link in entry.get("uniProtKBCrossReferences", []):
            links[link["database"]].append(link)
        yield ProteinRecord(
            accession=entry["primaryAccession"],
            entry_name=entry["uniProtkbId"],
            name=entry["proteinDescription"]["recommendedName"]["fullName"]["value"],
            function_text=_function_text(entry),
            sequence=entry["sequence"]["value"],
            mass_da=entry["sequence"]["molWeight"],
            hgnc_ids=[link["id"] for link in links["HGNC"]],
            mane_transcripts=[
                item["value"]
                for link in links["MANE-Select"]
                for item in link["properties"]
                if item["key"] == "RefSeqNucleotideId"
            ],
            features=[
                _read_feature(feature)
                for feature in entry.get("features", [])
                # A few features describe another version of the protein, with other positions.
                if "sequence" not in feature["location"]
            ],
        )


def _function_text(entry: dict[str, Any]) -> str | None:
    """What the protein does. Notes about fragments cut from it are left out."""
    texts = [
        text["value"]
        for comment in entry.get("comments", [])
        if comment["commentType"] == "FUNCTION" and "molecule" not in comment
        for text in comment["texts"]
    ]
    return "\n\n".join(texts) or None


def _read_feature(feature: dict[str, Any]) -> FeatureRecord:
    location = feature["location"]
    # A binding site often has no description, only the name of what binds there.
    description = feature.get("description") or feature.get("ligand", {}).get("name")
    return FeatureRecord(
        kind=feature["type"],
        start=location["start"].get("value"),
        end=location["end"].get("value"),
        description=description or None,
        evidence=[
            {
                key: item[name]
                for key, name in (("code", "evidenceCode"), ("source", "source"), ("id", "id"))
                if name in item
            }
            for item in feature.get("evidences", [])
        ],
    )


def load(release: Release, files: list[SourceFile]) -> Report:
    proteins = list(read_proteins(files[0].path))
    report = Report(loaded=len(proteins))
    with release.publish(report) as cursor:
        stage(
            cursor,
            "staged_protein",
            {
                "accession": "text",
                "entry_name": "text",
                "name": "text",
                "function_text": "text",
                "sequence": "text",
                "mass_da": "integer",
            },
            (
                (p.accession, p.entry_name, p.name, p.function_text, p.sequence, p.mass_da)
                for p in proteins
            ),
        )
        cursor.execute(
            "DELETE FROM protein WHERE accession NOT IN (SELECT accession FROM staged_protein)"
        )
        report.checks["proteins_removed"] = cursor.rowcount
        cursor.execute(
            "INSERT INTO protein (accession, entry_name, name, function_text, sequence, mass_da,"
            " release_id) SELECT *, %s FROM staged_protein"
            " ON CONFLICT (accession) DO UPDATE SET entry_name = excluded.entry_name,"
            " name = excluded.name, function_text = excluded.function_text,"
            " sequence = excluded.sequence, mass_da = excluded.mass_da,"
            " release_id = excluded.release_id",
            [release.id],
        )
        protein_ids = dict(cursor.execute("SELECT accession, id FROM protein").fetchall())
        cursor.execute("DELETE FROM protein_feature")
        report.checks["features"] = copy_rows(
            cursor,
            "protein_feature",
            ["protein_id", "kind", "start_position", "end_position", "description", "evidence"],
            (
                (
                    protein_ids[protein.accession],
                    feature.kind,
                    feature.start,
                    feature.end,
                    feature.description,
                    Jsonb(feature.evidence),
                )
                for protein in proteins
                for feature in protein.features
            ),
        )
        _link_transcripts(cursor, proteins, protein_ids, report)
    return report


def _link_transcripts(
    cursor: Cursor, proteins: list[ProteinRecord], protein_ids: dict[str, int], report: Report
) -> None:
    """Connect each transcript to its protein, and note if the two sequences are identical."""
    by_gene = defaultdict(list)
    for protein in proteins:
        for hgnc_id in protein.hgnc_ids:
            by_gene[hgnc_id].append(protein)
    transcripts = cursor.execute(
        "SELECT transcript.id, refseq_id, hgnc_id, coding_sequence FROM transcript"
        " JOIN gene ON gene.id = gene_id WHERE refseq_protein_id IS NOT NULL"
    ).fetchall()
    links = []
    for transcript_id, refseq_id, hgnc_id, coding_sequence in transcripts:
        sequence = translate_coding_sequence(coding_sequence)[:-1] if coding_sequence else None
        chosen = choose_proteins(by_gene[hgnc_id], refseq_id, sequence)
        links += [(transcript_id, protein_ids[p.accession], p.sequence == sequence) for p in chosen]
    cursor.execute("DELETE FROM protein_link")
    copy_rows(cursor, "protein_link", ["transcript_id", "protein_id", "sequence_identical"], links)
    linked = {transcript_id for transcript_id, *_ in links}
    identical = sum(same for *_, same in links)
    report.require(
        "transcripts_with_a_protein",
        # Nine in ten reference proteins are the same in both sources.
        release_is_small(len(transcripts)) or identical > 0.85 * len(transcripts),
        {
            "coding_transcripts": len(transcripts),
            "linked": len(linked),
            "sequence_identical": identical,
        },
    )


def release_is_small(transcripts: int) -> bool:
    """Tests load a handful of genes, where a percentage means nothing."""
    return transcripts < 1000


def choose_proteins(
    candidates: list[ProteinRecord], refseq_id: str, sequence: str | None
) -> list[ProteinRecord]:
    """A few genes, such as CDKN2A, make two unrelated proteins. Prefer the exact match."""
    return (
        [protein for protein in candidates if protein.sequence == sequence]
        or [protein for protein in candidates if refseq_id in protein.mane_transcripts]
        or (candidates if len(candidates) == 1 else [])
    )
