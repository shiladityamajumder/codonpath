"""API shapes for the sitemap."""

from enum import StrEnum

from app.core.schemas import APIModel


class PageKind(StrEnum):
    GENES = "genes"
    CONDITIONS = "conditions"
    VARIANTS = "variants"


class PageList(APIModel):
    # What stands in the address: a gene symbol, a condition key or a variant ID.
    keys: list[str]
