"""API shapes for conditions."""

from app.core.schemas import APIModel
from app.modules.sources.schemas import SourceRef
from app.modules.variants.schemas import ConditionRef


class ConditionGeneInfo(APIModel):
    symbol: str
    name: str
    variant_count: int
    # Reported as pathogenic or likely pathogenic when inherited.
    pathogenic_count: int


class ConditionListItem(APIModel):
    # Use it in /conditions/{key}.
    key: str
    name: str
    gene_count: int
    # At most 3, those with the most pathogenic variants first.
    genes: list[str]


class ConditionPage(APIModel):
    """Conditions in alphabetical order."""

    conditions: list[ConditionListItem]
    total: int
    page: int
    page_count: int
    sources: list[SourceRef]


class ConditionDetail(APIModel):
    """A disease or trait, and the genes in which ClinVar has variants reported for it.

    A gene in this list does not have to cause the condition: many reports are uncertain or benign.
    """

    condition: ConditionRef
    gene_count: int
    # At most 100, those with the most pathogenic variants first.
    genes: list[ConditionGeneInfo]
    sources: list[SourceRef]
