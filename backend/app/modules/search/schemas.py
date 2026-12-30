"""API shapes for search."""

from enum import StrEnum

from app.core.schemas import APIModel


class IdentifierKind(StrEnum):
    GENE = "gene"
    VARIANT = "variant"
    RSID = "rsid"
    PROTEIN = "protein"
    PROTEIN_CHANGE = "protein_change"


class Interpretation(APIModel):
    """One possible meaning of the text the user typed."""

    kind: IdentifierKind
    identifier: str


class SearchResult(APIModel):
    query: str
    interpretations: list[Interpretation]
