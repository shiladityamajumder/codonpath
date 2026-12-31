"""SQL for genes and their variants."""

from collections import defaultdict
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from typing import Any

from sqlalchemy import Select, and_, exists, func, select, tuple_
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.genes.models import AliasKind, Exon, Gene, GeneAlias, ManeStatus, Transcript
from app.modules.variants.models import (
    ClassificationGroup,
    ClinvarKind,
    ClinvarRecord,
    ClinvarRecordCondition,
    GeneVariantCount,
    Variant,
    VariantConsequence,
)
from app.science.consequence import Consequence

_GERMLINE = and_(
    ClinvarRecord.variant_id == VariantConsequence.variant_id,
    ClinvarRecord.kind == ClinvarKind.GERMLINE,
)


async def find_gene(session: AsyncSession, name: str) -> Gene | None:
    """By official symbol, Ensembl ID or HGNC ID, or else by a symbol the gene used to have."""
    text = name.upper()
    column = {"ENSG": Gene.ensembl_id, "HGNC": Gene.hgnc_id}.get(text[:4])
    if column is not None and text[4:].lstrip(":").isdigit():
        return (await session.scalars(select(Gene).where(column == text).order_by(Gene.id))).first()
    if gene := await session.scalar(select(Gene).where(func.upper(Gene.symbol) == text)):
        return gene
    previous = await session.scalars(
        select(Gene)
        .join(GeneAlias, GeneAlias.gene_id == Gene.id)
        .where(func.upper(GeneAlias.alias) == text, GeneAlias.kind == AliasKind.PREVIOUS)
        .limit(2)
    )
    found = previous.all()
    # Some old symbols belonged to several genes. Then we can't tell which one is meant.
    return found[0] if len(found) == 1 else None


@dataclass(frozen=True, slots=True)
class PlacedGene:
    """A gene with the place of its main transcript, and how many variants that has."""

    symbol: str
    name: str
    chromosome: str
    start: int
    end: int
    variant_count: int
    pathogenic_count: int


def select_placed_genes() -> Select[*tuple[Any, ...]]:
    """Without the few genes that have no place on the main chromosomes, such as ABO."""
    return (
        select(
            Gene.symbol,
            Gene.name,
            Transcript.chromosome,
            Transcript.start_position,
            Transcript.end_position,
            func.coalesce(GeneVariantCount.variant_count, 0),
            func.coalesce(GeneVariantCount.pathogenic_count, 0),
        )
        .join(Transcript, Transcript.gene_id == Gene.id)
        .outerjoin(GeneVariantCount, GeneVariantCount.gene_id == Gene.id)
        .where(Transcript.mane_status == ManeStatus.SELECT, Transcript.chromosome.is_not(None))
    )


async def count_genes_on(session: AsyncSession, chromosome: str) -> int:
    query = select(func.count(Transcript.id)).where(
        Transcript.mane_status == ManeStatus.SELECT, Transcript.chromosome == chromosome
    )
    return await session.scalar(query) or 0


async def list_genes_on(
    session: AsyncSession, chromosome: str, offset: int, limit: int
) -> list[PlacedGene]:
    """In the order in which they lie on the chromosome."""
    rows = await session.execute(
        select_placed_genes()
        .where(Transcript.chromosome == chromosome)
        .order_by(Transcript.start_position, Gene.id)
        .offset(offset)
        .limit(limit)
    )
    return [PlacedGene(*row) for row in rows]


async def find_aliases(session: AsyncSession, gene_id: int) -> Sequence[GeneAlias]:
    query = select(GeneAlias).where(GeneAlias.gene_id == gene_id)
    return (await session.scalars(query.order_by(GeneAlias.kind, GeneAlias.alias))).all()


async def find_transcripts(session: AsyncSession, gene_id: int) -> Sequence[Transcript]:
    query = select(Transcript).where(Transcript.gene_id == gene_id)
    return (await session.scalars(query.order_by(Transcript.mane_status.desc()))).all()


async def find_main_transcript(session: AsyncSession, gene_id: int) -> Transcript | None:
    query = select(Transcript).where(
        Transcript.gene_id == gene_id, Transcript.mane_status == ManeStatus.SELECT
    )
    found: Transcript | None = await session.scalar(query)
    return found


async def find_exons(session: AsyncSession, transcript_ids: Iterable[int]) -> dict[int, list[Exon]]:
    query = select(Exon).where(Exon.transcript_id.in_(list(transcript_ids)))
    exons = defaultdict(list)
    for exon in await session.scalars(query.order_by(Exon.transcript_id, Exon.number)):
        exons[exon.transcript_id].append(exon)
    return exons


@dataclass(frozen=True, slots=True)
class VariantFilter:
    consequences: Sequence[Consequence] = ()
    classifications: Sequence[ClassificationGroup] = ()
    min_stars: int = 0
    first_position: int | None = None
    last_position: int | None = None
    condition_id: int | None = None


@dataclass(frozen=True, slots=True)
class Cursor:
    """The last variant of the previous page."""

    protein_position: int | None
    variant_id: int


type VariantRow = tuple[Variant, VariantConsequence, ClinvarRecord | None]


async def list_variants(
    session: AsyncSession,
    transcript_id: int,
    wanted: VariantFilter,
    after: Cursor | None,
    limit: int,
) -> list[VariantRow]:
    """First the variants with a protein position, then the others.

    These are two queries, because one that covers both cannot use the index to find its place.
    """
    position, variant_id = VariantConsequence.protein_position, VariantConsequence.variant_id
    query = _filtered(transcript_id, wanted)
    rows: list[VariantRow] = []
    if after is None or after.protein_position is not None:
        in_protein = query.where(position.is_not(None)).order_by(position, variant_id)
        if after:
            in_protein = in_protein.where(
                tuple_(position, variant_id) > (after.protein_position, after.variant_id)
            )
        rows += [(row[0], row[1], row[2]) for row in await session.execute(in_protein.limit(limit))]
    asks_for_positions = wanted.first_position is not None or wanted.last_position is not None
    if len(rows) < limit and not asks_for_positions:
        others = query.where(position.is_(None)).order_by(variant_id)
        if after and after.protein_position is None:
            others = others.where(variant_id > after.variant_id)
        found = await session.execute(others.limit(limit - len(rows)))
        rows += [(row[0], row[1], row[2]) for row in found]
    return rows


def _filtered(
    transcript_id: int, wanted: VariantFilter
) -> Select[Variant, VariantConsequence, ClinvarRecord]:
    query = (
        select(Variant, VariantConsequence, ClinvarRecord)
        .join(VariantConsequence, VariantConsequence.variant_id == Variant.id)
        .outerjoin(ClinvarRecord, _GERMLINE)
        .where(VariantConsequence.transcript_id == transcript_id)
    )
    if wanted.consequences:
        query = query.where(VariantConsequence.consequence.in_(wanted.consequences))
    if wanted.classifications:
        query = query.where(ClinvarRecord.classification_group.in_(wanted.classifications))
    if wanted.min_stars:
        query = query.where(ClinvarRecord.stars >= wanted.min_stars)
    if wanted.first_position is not None:
        query = query.where(VariantConsequence.protein_position >= wanted.first_position)
    if wanted.last_position is not None:
        query = query.where(VariantConsequence.protein_position <= wanted.last_position)
    if wanted.condition_id is not None:
        query = query.where(
            exists().where(
                ClinvarRecordCondition.variant_id == VariantConsequence.variant_id,
                ClinvarRecordCondition.condition_id == wanted.condition_id,
            )
        )
    return query


@dataclass(frozen=True, slots=True)
class MapCount:
    protein_position: int | None
    consequence: Consequence
    group: ClassificationGroup | None
    stars: int | None
    count: int


async def count_for_map(session: AsyncSession, transcript_id: int) -> Sequence[MapCount]:
    """Variants that look the same on the map are counted together."""
    columns = (
        VariantConsequence.protein_position,
        VariantConsequence.consequence,
        ClinvarRecord.classification_group,
        ClinvarRecord.stars,
    )
    rows = await session.execute(
        select(*columns, func.count())
        .select_from(VariantConsequence)
        .outerjoin(ClinvarRecord, _GERMLINE)
        .where(VariantConsequence.transcript_id == transcript_id)
        .group_by(*columns)
        .order_by(*columns)
    )
    return [MapCount(*row) for row in rows]
