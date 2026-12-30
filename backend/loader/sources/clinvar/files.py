"""Downloads both ClinVar files and cuts them into pieces.

A piece is one region of a chromosome. Pieces are small enough to hold in memory and can be
processed at the same time. Variants that are close on the chromosome also end up close together in
the database, which makes gene pages fast.
"""

import csv
import gzip
import json
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import TextIO

import httpx2 as httpx

from app.db.types import CHROMOSOMES
from app.modules.variants.models import ClinvarKind
from loader.downloads import SourceFile, fetch
from loader.releases import Candidate
from loader.sources.clinvar.records import ConditionName, read_conditions, reason_to_skip

_FOLDER_URL = "https://ftp.ncbi.nlm.nih.gov/pub/clinvar/"
_SUMMARY = "tab_delimited/variant_summary.txt.gz"
_VCF = "vcf_GRCh38/clinvar.vcf.gz"

_REGION_SIZE = 25_000_000
# The ends of X and Y are the same. ClinVar's VCF lists those variants on X only.
_SHARED_WITH_Y = (range(1, 2_781_480), range(155_701_383, 156_040_896))

# VCF fields with the conditions of each kind of result.
_CONDITION_FIELDS = {
    ClinvarKind.GERMLINE: ("CLNDN", "CLNDISDB"),
    ClinvarKind.SOMATIC_IMPACT: ("SCIDN", "SCIDISDB"),
    ClinvarKind.ONCOGENICITY: ("ONCDN", "ONCDISDB"),
}


@dataclass(frozen=True, slots=True)
class Pieces:
    folder: Path
    names: list[str]
    conditions: list[ConditionName]
    # GRCh38 rows in the summary table, and why some were left out.
    rows: int
    skipped: Counter[str]


def find(client: httpx.Client, folder: Path) -> tuple[Candidate, list[SourceFile]]:
    files = []
    for name in (_SUMMARY, _VCF):
        url = _FOLDER_URL + name
        checksum = client.get(url + ".md5").raise_for_status().text.split()[0]
        files.append(fetch(client, url, folder, checksum))
    summary = files[0]
    version = summary.released_on.isoformat()
    return Candidate("clinvar", version, summary.url, summary.checksum, summary.released_on), files


def cut_into_pieces(
    summary: Path, vcf: Path, folder: Path, genes: tuple[str, ...] | None
) -> Pieces:
    folder.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(2) as pool:
        rows = pool.submit(_cut_summary, summary, folder, genes)
        conditions = pool.submit(_cut_vcf, vcf, folder, genes)
        total, skipped = rows.result()
        found = conditions.result()
    names = sorted(path.stem for path in folder.glob("*.summary"))
    return Pieces(folder, names, found, total, skipped)


class _Writers:
    """Keeps one open file per piece."""

    def __init__(self, folder: Path, ending: str) -> None:
        self._folder, self._ending = folder, ending
        self._files: dict[str, TextIO] = {}

    def write(self, chromosome: str, position: int, line: str) -> None:
        number = CHROMOSOMES.index(chromosome)
        piece = f"{number:02d}-{position // _REGION_SIZE:02d}"
        if piece not in self._files:
            path = self._folder / f"{piece}.{self._ending}"
            self._files[piece] = path.open("w", encoding="utf-8", newline="\n")
        self._files[piece].write(line)

    def close(self) -> None:
        for file in self._files.values():
            file.close()


def _cut_summary(
    path: Path, folder: Path, genes: tuple[str, ...] | None
) -> tuple[int, Counter[str]]:
    writers = _Writers(folder, "summary")
    skipped: Counter[str] = Counter()
    total = 0
    with gzip.open(path, "rt", encoding="utf-8") as file:
        header = file.readline().lstrip("#")
        columns = header.rstrip("\n").split("\t")
        (folder / "header.txt").write_text(header, encoding="utf-8")
        gene, assembly, chromosome, position, ref, alt = (
            columns.index(name)
            for name in (
                "GeneSymbol",
                "Assembly",
                "Chromosome",
                "PositionVCF",
                "ReferenceAlleleVCF",
                "AlternateAlleleVCF",
            )
        )
        for line in file:
            # The file repeats every variant for the older genome build. This test is quick.
            if "\tGRCh38\t" not in line:
                continue
            row = line.split("\t")
            if row[assembly] != "GRCh38" or (genes and not set(row[gene].split(";")) & set(genes)):
                continue
            total += 1
            if reason := reason_to_skip(row[chromosome], row[ref], row[alt], CHROMOSOMES):
                skipped[reason] += 1
            else:
                writers.write(row[chromosome], int(row[position]), line)
    writers.close()
    return total, skipped


def _cut_vcf(path: Path, folder: Path, genes: tuple[str, ...] | None) -> list[ConditionName]:
    """Write ClinVar ID, consequence terms and condition numbers, and return the conditions."""
    writers = _Writers(folder, "vcf")
    # The same name with the same MedGen ID is one condition.
    numbers: dict[tuple[str, str | None], int] = {}
    conditions: list[ConditionName] = []
    # Few different texts are repeated millions of times, so remember what each one means.
    known: dict[tuple[str, str], list[int]] = {}

    def number_of(condition: ConditionName) -> int:
        key = (condition.name, condition.medgen_id)
        if key not in numbers:
            conditions.append(condition)
            numbers[key] = len(conditions)
        return numbers[key]

    with gzip.open(path, "rt", encoding="utf-8") as file:
        for line in file:
            if line.startswith("#"):
                continue
            chromosome, position, clinvar_id, *_, information = line.rstrip("\n").split("\t")
            if chromosome not in CHROMOSOMES:
                continue
            fields = dict(part.split("=", 1) for part in information.split(";") if "=" in part)
            if genes and not _gene_symbols(fields) & set(genes):
                continue
            found = {}
            for kind, (names, identifiers) in _CONDITION_FIELDS.items():
                if names not in fields:
                    continue
                text = (fields[names], fields.get(identifiers, ""))
                if text not in known:
                    known[text] = sorted({number_of(item) for item in read_conditions(*text)})
                if known[text]:
                    found[kind.value] = known[text]
            output = f"{clinvar_id}\t{fields.get('MC', '')}\t{json.dumps(found)}\n"
            writers.write(chromosome, int(position), output)
            if chromosome == "X" and any(int(position) in part for part in _SHARED_WITH_Y):
                _write_for_y(writers, int(position), output)
    writers.close()
    return conditions


def _write_for_y(writers: _Writers, position: int, line: str) -> None:
    second_end = _SHARED_WITH_Y[1]
    # The second shared region ends at 156,040,895 on X and at 57,227,415 on Y.
    moved = position - second_end.stop + 57_227_416 if position in second_end else position
    writers.write("Y", moved, line)


def _gene_symbols(fields: dict[str, str]) -> set[str]:
    return {part.split(":", 1)[0] for part in fields.get("GENEINFO", "").split("|")}


def read_summary_piece(pieces: Pieces, name: str) -> list[dict[str, str]]:
    columns = (pieces.folder / "header.txt").read_text(encoding="utf-8").rstrip("\n").split("\t")
    with (pieces.folder / f"{name}.summary").open(encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file, columns, delimiter="\t", quoting=csv.QUOTE_NONE))


def read_vcf_piece(pieces: Pieces, name: str) -> dict[str, tuple[str, dict[str, list[int]]]]:
    path = pieces.folder / f"{name}.vcf"
    if not path.exists():
        return {}
    with path.open(encoding="utf-8") as file:
        rows = (line.rstrip("\n").split("\t") for line in file)
        return {clinvar_id: (terms, json.loads(found)) for clinvar_id, terms, found in rows}


def condition_rows(pieces: Pieces) -> list[tuple[int, str, str | None, str | None]]:
    return [
        (number, item.name, item.medgen_id, item.mondo_id)
        for number, item in enumerate(pieces.conditions, 1)
    ]
