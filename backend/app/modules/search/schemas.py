"""API shapes for search."""

from enum import StrEnum

from app.core.schemas import APIModel


class IdentifierKind(StrEnum):
    GENE = "gene"
    VARIANT = "variant"
    RSID = "rsid"
    PROTEIN = "protein"
    PROTEIN_CHANGE = "protein_change"
    DNA_CHANGE = "dna_change"


class Interpretation(APIModel):
    """One possible meaning of the text the user typed."""

    kind: IdentifierKind
    identifier: str


class SuggestionKind(StrEnum):
    GENE = "gene"
    VARIANT = "variant"
    RSID = "rsid"
    PROTEIN = "protein"
    CONDITION = "condition"


class Suggestion(APIModel):
    """Something that exists and matches the text, with enough detail to choose from."""

    kind: SuggestionKind
    # What to put in the address of its page: HBB, 11-5227002-T-A, P68871, C0002895.
    identifier: str
    title: str
    # One line that helps to tell similar results apart.
    context: str | None
    # Why this result is shown, when that isn't obvious: an older name or older numbering.
    note: str | None = None


class SearchResult(APIModel):
    query: str
    # Exact matches only. Empty when nothing with this name exists.
    interpretations: list[Interpretation]
    suggestions: list[Suggestion]
    # Shown when nothing matches the text: why, or that the suggestions are only similar names.
    message: str | None
