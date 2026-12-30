"""Reads a variant ID such as 11-5227002-T-A."""

import hashlib
import re
from dataclasses import dataclass

from app.core.errors import InvalidInputError
from app.science.alleles import trim_alleles

_ID = re.compile(
    r"(?:chr)?(?P<chromosome>[1-9]|1\d|2[0-2]|X|Y|MT?)-(?P<position>[1-9]\d{0,8})-"
    r"(?:(?P<ref>[ACGT]+)-(?P<alt>[ACGT]+)|(?P<fingerprint>[0-9A-F]{32}))",
    re.IGNORECASE,
)
# The database builds the same ID, see _PUBLIC_ID in models.py.
_LONGEST_READABLE = 60


@dataclass(frozen=True, slots=True)
class VariantId:
    chromosome: str
    position: int
    # Empty for long changes, whose ID holds a fingerprint of the letters instead.
    ref: str | None = None
    alt: str | None = None
    fingerprint: str | None = None

    def __str__(self) -> str:
        return f"{self.chromosome}-{self.position}-{self._letters()}"

    def _letters(self) -> str:
        if self.ref is None or self.alt is None:
            return self.fingerprint or ""
        letters = f"{self.ref}-{self.alt}"
        if len(self.ref) + len(self.alt) <= _LONGEST_READABLE:
            return letters
        return hashlib.md5(letters.encode(), usedforsecurity=False).hexdigest()

    def trimmed(self) -> "VariantId":
        """The same change without letters that stay the same."""
        if self.ref is None or self.alt is None:
            return self
        return VariantId(self.chromosome, *trim_alleles(self.position, self.ref, self.alt))


def find_variant_id(text: str) -> VariantId | None:
    match = _ID.fullmatch(text.strip())
    if not match:
        return None
    chromosome = match["chromosome"].upper()
    ref, alt = (match[side].upper() if match[side] else None for side in ("ref", "alt"))
    if ref is not None and ref == alt:
        return None
    return VariantId(
        chromosome="MT" if chromosome == "M" else chromosome,
        position=int(match["position"]),
        ref=ref,
        alt=alt,
        fingerprint=match["fingerprint"].lower() if match["fingerprint"] else None,
    )


def read_variant_id(text: str) -> VariantId:
    if variant_id := find_variant_id(text):
        return variant_id
    raise InvalidInputError(
        "Write a variant as chromosome-position-before-after, for example 11-5227002-T-A.",
        code="invalid_variant_id",
    )
