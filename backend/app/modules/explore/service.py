"""Puts the Explore page together."""

import math

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.conditions.repository import find_conditions, find_top_genes
from app.modules.explore import repository
from app.modules.explore.schemas import (
    ChromosomeGene,
    ChromosomeInfo,
    ExploreOverview,
    Topic,
    TopicCondition,
)
from app.modules.explore.topics import TOPICS
from app.modules.sources.models import Source
from app.modules.sources.service import Releases
from app.science.genome import CHROMOSOME_LENGTHS

_PART_LENGTH = 5_000_000
_TOP_GENES = 8


async def get_overview(session: AsyncSession, releases: Releases) -> ExploreOverview:
    return ExploreOverview(
        topics=await _fill_topics(session),
        condition_count=await repository.count_all_conditions(session),
        chromosomes=await _describe_chromosomes(session),
        part_length=_PART_LENGTH,
        sources=releases.refs(Source.CLINVAR, Source.MANE, Source.HGNC),
    )


async def _fill_topics(session: AsyncSession) -> list[Topic]:
    """ClinVar sometimes drops an ID. Such a condition is left out, so that no link is broken."""
    wanted = [choice.medgen_id for _, choices in TOPICS for choice in choices]
    found = await find_conditions(session, wanted)
    ids = {condition.medgen_id: condition.id for condition in found}
    genes = await find_top_genes(session, ids.values())
    topics = [
        Topic(
            title=title,
            conditions=[
                TopicCondition(
                    key=choice.medgen_id,
                    name=choice.name,
                    summary=choice.summary,
                    gene=next(iter(genes.get(ids[choice.medgen_id], [])), None),
                )
                for choice in choices
                if choice.medgen_id in ids
            ],
        )
        for title, choices in TOPICS
    ]
    return [topic for topic in topics if topic.conditions]


async def _describe_chromosomes(session: AsyncSession) -> list[ChromosomeInfo]:
    parts = {
        name: [0] * math.ceil(length / _PART_LENGTH) for name, length in CHROMOSOME_LENGTHS.items()
    }
    for row in await repository.count_genes_by_part(session, _PART_LENGTH):
        parts[row.chromosome][row.part] = row.genes
    top_genes = await repository.find_top_genes_by_chromosome(session, _TOP_GENES)
    return [
        ChromosomeInfo(
            name=name,
            length=length,
            gene_count=sum(parts[name]),
            genes_per_part=parts[name],
            top_genes=[ChromosomeGene.model_validate(gene) for gene in top_genes.get(name, [])],
        )
        for name, length in CHROMOSOME_LENGTHS.items()
    ]
