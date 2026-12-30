"""Official human gene names from the HGNC."""

import base64
import csv
from collections.abc import Iterator
from dataclasses import dataclass, field
from pathlib import Path

import httpx2 as httpx

from loader.database import copy_rows, stage
from loader.downloads import SourceFile, fetch
from loader.releases import Candidate, Release, Report

FILE_URL = "https://storage.googleapis.com/public-download-files/hgnc/tsv/tsv/hgnc_complete_set.txt"


@dataclass(frozen=True, slots=True)
class GeneRecord:
    hgnc_id: str
    symbol: str
    name: str
    locus_group: str
    cytogenetic_location: str | None
    ensembl_id: str | None
    ncbi_id: int | None
    # Alias -> "previous" or "alternative".
    aliases: dict[str, str] = field(default_factory=dict)


def find(client: httpx.Client, folder: Path) -> tuple[Candidate, list[SourceFile]]:
    response = client.head(FILE_URL)
    response.raise_for_status()
    # Google Storage sends the MD5 checksum in base64, next to a second kind of checksum.
    hashes = dict(
        part.strip().split("=", 1)
        for header in response.headers.get_list("x-goog-hash")
        for part in header.split(",")
    )
    file = fetch(client, FILE_URL, folder, base64.b64decode(hashes["md5"]).hex())
    version = file.released_on.isoformat()
    return Candidate("hgnc", version, file.url, file.checksum, file.released_on), [file]


def read_genes(path: Path) -> Iterator[GeneRecord]:
    with path.open(encoding="utf-8", newline="") as file:
        for row in csv.DictReader(file, delimiter="\t"):
            aliases = dict.fromkeys(_split(row["alias_symbol"]), "alternative")
            aliases |= dict.fromkeys(_split(row["prev_symbol"]), "previous")
            aliases.pop(row["symbol"], None)
            yield GeneRecord(
                hgnc_id=row["hgnc_id"],
                symbol=row["symbol"],
                name=row["name"],
                locus_group=row["locus_group"],
                cytogenetic_location=row["location"] or None,
                ensembl_id=row["ensembl_gene_id"] or None,
                ncbi_id=int(row["entrez_id"]) if row["entrez_id"] else None,
                aliases=aliases,
            )


def load(release: Release, files: list[SourceFile]) -> Report:
    genes = list(read_genes(files[0].path))
    report = Report(loaded=len(genes))
    with release.publish(report) as cursor:
        stage(
            cursor,
            "staged_gene",
            {
                "hgnc_id": "text",
                "symbol": "text",
                "name": "text",
                "locus_group": "text",
                "cytogenetic_location": "text",
                "ensembl_id": "text",
                "ncbi_id": "integer",
            },
            (
                (
                    gene.hgnc_id,
                    gene.symbol,
                    gene.name,
                    gene.locus_group,
                    gene.cytogenetic_location,
                    gene.ensembl_id,
                    gene.ncbi_id,
                )
                for gene in genes
            ),
        )
        cursor.execute("DELETE FROM gene WHERE hgnc_id NOT IN (SELECT hgnc_id FROM staged_gene)")
        report.checks["genes_removed"] = cursor.rowcount
        # Genes sometimes swap symbols. Clearing them first avoids a clash halfway through.
        cursor.execute(
            "UPDATE gene SET symbol = '~' || gene.id, ncbi_id = NULL FROM staged_gene AS new"
            " WHERE new.hgnc_id = gene.hgnc_id"
            " AND (new.symbol, new.ncbi_id) IS DISTINCT FROM (gene.symbol, gene.ncbi_id)"
        )
        cursor.execute(
            "INSERT INTO gene (hgnc_id, symbol, name, locus_group, cytogenetic_location,"
            " ensembl_id, ncbi_id, release_id)"
            " SELECT hgnc_id, symbol, name, locus_group, cytogenetic_location, ensembl_id,"
            " ncbi_id, %s FROM staged_gene ORDER BY symbol"
            " ON CONFLICT (hgnc_id) DO UPDATE SET symbol = excluded.symbol, name = excluded.name,"
            " locus_group = excluded.locus_group,"
            " cytogenetic_location = excluded.cytogenetic_location,"
            " ensembl_id = excluded.ensembl_id, ncbi_id = excluded.ncbi_id,"
            " release_id = excluded.release_id",
            [release.id],
        )
        gene_ids = dict(cursor.execute("SELECT hgnc_id, id FROM gene").fetchall())
        cursor.execute("DELETE FROM gene_alias")
        report.checks["aliases"] = copy_rows(
            cursor,
            "gene_alias",
            ["gene_id", "alias", "kind"],
            (
                (gene_ids[gene.hgnc_id], alias, kind)
                for gene in genes
                for alias, kind in gene.aliases.items()
            ),
        )
    return report


def _split(text: str) -> list[str]:
    return [part for part in text.split("|") if part]
