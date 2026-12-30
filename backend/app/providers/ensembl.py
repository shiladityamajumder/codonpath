"""Looks up rsIDs at Ensembl. We store ClinVar's variants; Ensembl knows many more."""

import json
from dataclasses import asdict, dataclass
from http import HTTPStatus
from typing import Any

import httpx2 as httpx

from app.core.cache import Cache
from app.core.config import Settings
from app.core.errors import NotFoundError, SourceUnavailableError
from app.db.types import CHROMOSOMES
from app.providers.http import SourceClient
from app.science.alleles import is_dna, trim_alleles

_URL = "https://rest.ensembl.org"
_ONE_WEEK = 7 * 24 * 3600
_ONE_DAY = 24 * 3600


@dataclass(frozen=True, slots=True)
class Allele:
    chromosome: str
    position: int
    ref: str
    alt: str


class Ensembl:
    def __init__(self, client: httpx.AsyncClient, cache: Cache, settings: Settings) -> None:
        self._source = SourceClient("Ensembl", client, settings)
        self._cache = cache

    async def find_alleles(self, rsid: int) -> list[Allele]:
        """Every known letter change for this rsID on GRCh38. Empty if Ensembl does not know it."""
        key = f"ensembl:rsid:{rsid}"
        if (saved := await self._cache.get(key)) is not None:
            return [Allele(**allele) for allele in json.loads(saved)]
        try:
            # Ensembl answers 400, not 404, when it does not know an rsID.
            record = await self._source.get_json(
                f"{_URL}/variation/human/rs{rsid}", unknown=HTTPStatus.BAD_REQUEST
            )
            alleles = _read_alleles(record)
        except NotFoundError:
            alleles = []
        text = json.dumps([asdict(allele) for allele in alleles])
        await self._cache.set(key, text, _ONE_WEEK if alleles else _ONE_DAY)
        return alleles


def _read_alleles(record: dict[str, Any]) -> list[Allele]:
    """`T/A/C/G` means that T was replaced by A, C or G."""
    alleles = []
    try:
        for place in record["mappings"]:
            if place["assembly_name"] != "GRCh38" or place["seq_region_name"] not in CHROMOSOMES:
                continue
            ref, *others = place["allele_string"].split("/")
            for alt in others:
                # Skips "-" and descriptions such as "HGMD_MUTATION": they are not exact letters.
                if is_dna(ref) and is_dna(alt) and ref != alt and place["strand"] == 1:
                    change = trim_alleles(place["start"], ref, alt)
                    alleles.append(Allele(place["seq_region_name"], *change))
    except (KeyError, TypeError, AttributeError) as error:
        raise SourceUnavailableError("Ensembl sent an answer we do not understand.") from error
    return alleles
