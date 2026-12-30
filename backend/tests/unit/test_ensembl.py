"""Ensembl's answers, as it really sends them (checked on 30 December 2026)."""

from typing import Any

import httpx2 as httpx
import pytest

from app.core.config import Settings
from app.core.errors import SourceUnavailableError
from app.providers.ensembl import Allele, Ensembl


class MemoryCache:
    def __init__(self) -> None:
        self.values: dict[str, str] = {}

    async def get(self, key: str) -> str | None:
        return self.values.get(key)

    async def set(self, key: str, value: str, seconds: int) -> None:
        self.values[key] = value


def place(alleles: str, **changes: Any) -> dict[str, Any]:
    return {
        "assembly_name": "GRCh38",
        "seq_region_name": "11",
        "start": 5227002,
        "end": 5227002,
        "allele_string": alleles,
        "strand": 1,
    } | changes


class FakeServer:
    def __init__(self, status: int, body: Any) -> None:
        self.answer = (status, body)
        self.calls = 0

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.calls += 1
        status, body = self.answer
        return httpx.Response(status, json=body)


def ensembl(server: FakeServer, settings: Settings) -> Ensembl:
    client = httpx.AsyncClient(transport=httpx.MockTransport(server))
    fast = settings.model_copy(update={"source_max_retries": 0})
    return Ensembl(client, MemoryCache(), fast)  # type: ignore[arg-type]


async def test_reads_every_change_and_remembers_it(settings: Settings):
    server = FakeServer(200, {"mappings": [place("T/A/C/G")]})
    source = ensembl(server, settings)

    expected = [Allele("11", 5227002, "T", alt) for alt in "ACG"]
    assert await source.find_alleles(334) == expected
    assert await source.find_alleles(334) == expected
    assert server.calls == 1


@pytest.mark.parametrize(
    "mapping",
    [
        place("T/A", assembly_name="GRCh37"),
        place("T/A", seq_region_name="HSCHR11_1_CTG1"),
        place("-/A"),
        place("T/HGMD_MUTATION"),
        place("T/A", strand=-1),
    ],
)
async def test_skips_what_we_cannot_place_exactly(settings: Settings, mapping: dict[str, Any]):
    source = ensembl(FakeServer(200, {"mappings": [mapping]}), settings)

    assert await source.find_alleles(1) == []


async def test_removes_letters_that_stay_the_same(settings: Settings):
    server = FakeServer(200, {"mappings": [place("GGG/GGGG")]})

    assert await ensembl(server, settings).find_alleles(1) == [Allele("11", 5227002, "G", "GG")]


async def test_an_unknown_rsid_is_not_an_error(settings: Settings):
    server = FakeServer(400, {"error": "rs9 not found for human"})

    assert await ensembl(server, settings).find_alleles(9) == []


async def test_an_answer_in_a_new_format_is_reported(settings: Settings):
    with pytest.raises(SourceUnavailableError):
        await ensembl(FakeServer(200, {"changed": []}), settings).find_alleles(1)


async def test_stops_asking_when_ensembl_keeps_failing(settings: Settings):
    server = FakeServer(503, {})
    source = ensembl(server, settings)

    for _ in range(5):
        with pytest.raises(SourceUnavailableError):
            await source.find_alleles(1)
    assert server.calls == 3
