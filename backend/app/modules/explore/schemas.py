"""API shapes for the Explore page."""

from app.core.schemas import APIModel
from app.modules.sources.schemas import SourceRef


class TopicCondition(APIModel):
    # Use it in /conditions/{key}.
    key: str
    # The everyday name. ClinVar's own name can be longer.
    name: str
    summary: str
    # The gene with the most pathogenic variants reported for the condition.
    gene: str | None


class Topic(APIModel):
    title: str
    conditions: list[TopicCondition]


class ChromosomeGene(APIModel):
    symbol: str
    name: str
    start: int
    # Reported as pathogenic or likely pathogenic when inherited.
    pathogenic_count: int


class ChromosomeInfo(APIModel):
    name: str
    length: int
    gene_count: int
    # How many genes begin in each part. Every part has `partLength` letters, except the last.
    genes_per_part: list[int]
    # At most 8, those with the most pathogenic variants first.
    top_genes: list[ChromosomeGene]


class ExploreOverview(APIModel):
    # Our own choice of well-known conditions. Everything else is in the full list.
    topics: list[Topic]
    condition_count: int
    chromosomes: list[ChromosomeInfo]
    part_length: int
    sources: list[SourceRef]
