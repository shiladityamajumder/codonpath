"""Loads small excerpts of the real files into the test database."""

import gzip
import json
from collections.abc import Callable, Iterator
from datetime import date
from functools import partial
from pathlib import Path

import pytest
from sqlalchemy.engine import URL

from loader import releases
from loader.database import Connection, connect
from loader.downloads import SourceFile
from loader.releases import Candidate, Release, Report
from loader.sources import alphafold, clinvar, hgnc, mane, uniprot

FIXTURES = Path(__file__).parent / "fixtures"
RELEASED = date(2026, 12, 28)


def make_source_file(folder: Path, name: str) -> SourceFile:
    """A test file, compressed when the real one is."""
    path = FIXTURES / name
    if not name.startswith("hgnc"):
        path = folder / f"{name}.gz"
        path.write_bytes(gzip.compress((FIXTURES / name).read_bytes()))
    return SourceFile(path, f"https://example.org/{name}", "checksum", RELEASED)


@pytest.fixture
def source_file(tmp_path: Path) -> Callable[[str], SourceFile]:
    return partial(make_source_file, tmp_path)


@pytest.fixture
def connection(database_url: URL) -> Iterator[Connection]:
    """The loader commits its work, so these tests empty the tables afterwards."""
    with connect(database_url.render_as_string(hide_password=False)) as connection:
        yield connection
        empty_tables(connection)


def empty_tables(connection: Connection) -> None:
    connection.execute("DROP SCHEMA IF EXISTS incoming CASCADE")
    connection.execute("TRUNCATE data_release, condition RESTART IDENTITY CASCADE")


class Loaders:
    """Loads each source from its test files."""

    def __init__(self, connection: Connection, source_file: Callable[[str], SourceFile]) -> None:
        self.connection = connection
        self._file = source_file

    def begin(self, source: str, version: str = "1") -> Release:
        candidate = Candidate(source, version, "https://example.org", "checksum", RELEASED)
        return releases.begin(self.connection, candidate, {}, sample=False)

    def hgnc(self, version: str = "1") -> Report:
        return hgnc.load(self.begin("hgnc", version), [self._file("hgnc.txt")])

    def mane(self, version: str = "1") -> Report:
        names = ("mane_summary.txt", "mane_genomic.gff", "mane_rna.fna", "mane_protein.faa")
        return mane.load(self.begin("mane", version), [self._file(name) for name in names])

    def uniprot(self) -> Report:
        return uniprot.load(self.begin("uniprot"), [self._file("uniprot.json")])

    def alphafold(self) -> Report:
        lines = (FIXTURES / "alphafold.jsonl").read_text(encoding="utf-8").splitlines()
        answers = map(json.loads, lines)
        models = {answer["accession"]: answer["model"] for answer in answers}
        sequences = alphafold.find_accessions(self.connection, None)
        return alphafold.load(self.begin("alphafold"), models, sequences)

    def clinvar(self, version: str = "1") -> Report:
        files = [self._file("clinvar_summary.txt"), self._file("clinvar.vcf")]
        return clinvar.load(self.begin("clinvar", version), files, None)


@pytest.fixture
def loaders(connection: Connection, source_file: Callable[[str], SourceFile]) -> Loaders:
    return Loaders(connection, source_file)
