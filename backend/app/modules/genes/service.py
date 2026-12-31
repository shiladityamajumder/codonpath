"""Genes, and the variants found in them."""

import base64
import binascii
import re
from collections import Counter

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import Cache
from app.core.errors import InvalidInputError, NotFoundError
from app.core.paging import PAGE_SIZE, count_pages
from app.modules.conditions.repository import find_condition
from app.modules.genes import repository
from app.modules.genes.models import Gene, Transcript
from app.modules.genes.repository import Cursor, VariantFilter, VariantRow
from app.modules.genes.schemas import (
    AliasInfo,
    ExonInfo,
    GeneDetail,
    GeneListItem,
    GenePage,
    GeneProtein,
    GeneVariant,
    GeneVariantPage,
    TranscriptInfo,
    VariantMap,
)
from app.modules.proteins.repository import LinkedProtein, find_proteins
from app.modules.sources.models import Source
from app.modules.sources.service import Releases
from app.modules.variants.models import ClassificationGroup
from app.modules.variants.schemas import ClinvarSummary, ProteinChangeCheck
from app.science.consequence import Consequence

_VARIANT_SOURCES = (Source.CLINVAR, Source.MANE, Source.HGNC)
_CONSEQUENCES = list(Consequence)
_CLASSIFICATIONS = list(ClassificationGroup)
_NONE = -1
_ONE_DAY = 24 * 3600
_CURSOR = re.compile(r"(\d+|-):(\d+)")


async def list_genes(
    session: AsyncSession, releases: Releases, chromosome: str, page: int
) -> GenePage:
    total = await repository.count_genes_on(session, chromosome)
    page_count = count_pages(total, page)
    found = await repository.list_genes_on(session, chromosome, (page - 1) * PAGE_SIZE, PAGE_SIZE)
    return GenePage(
        genes=[GeneListItem.model_validate(gene) for gene in found],
        total=total,
        page=page,
        page_count=page_count,
        sources=releases.refs(Source.HGNC, Source.MANE, Source.CLINVAR),
    )


async def get_gene(session: AsyncSession, releases: Releases, name: str) -> GeneDetail:
    gene = await _find_gene(session, name)
    aliases = await repository.find_aliases(session, gene.id)
    transcripts = await repository.find_transcripts(session, gene.id)
    ids = [transcript.id for transcript in transcripts]
    exons = await repository.find_exons(session, ids)
    proteins = await find_proteins(session, ids)
    return GeneDetail(
        symbol=gene.symbol,
        name=gene.name,
        hgnc_id=gene.hgnc_id,
        ensembl_id=gene.ensembl_id,
        ncbi_id=gene.ncbi_id,
        locus_group=gene.locus_group,
        cytogenetic_location=gene.cytogenetic_location,
        aliases=[AliasInfo(alias=row.alias, kind=row.kind) for row in aliases],
        transcripts=[
            _describe_transcript(
                row,
                [
                    ExonInfo(number=exon.number, start=exon.start_position, end=exon.end_position)
                    for exon in exons.get(row.id, [])
                ],
                proteins.get(row.id),
            )
            for row in transcripts
        ],
        sources=releases.refs(Source.HGNC, Source.MANE, Source.UNIPROT),
    )


async def _find_gene(session: AsyncSession, name: str) -> Gene:
    gene = await repository.find_gene(session, name)
    if gene is None:
        raise NotFoundError(f"There is no human gene called {name}.", code="gene_not_found")
    return gene


def _describe_transcript(
    row: Transcript, exons: list[ExonInfo], protein: LinkedProtein | None
) -> TranscriptInfo:
    return TranscriptInfo(
        refseq_id=row.refseq_id,
        ensembl_id=row.ensembl_id,
        mane_status=row.mane_status,
        chromosome=row.chromosome,
        start=row.start_position,
        end=row.end_position,
        strand=row.strand,
        coding_start=row.coding_start,
        coding_end=row.coding_end,
        protein_length=_protein_length(row),
        exons=exons,
        protein=GeneProtein(
            accession=protein.accession,
            name=protein.name,
            length=protein.length,
            can_show_position=protein.sequence_identical,
        )
        if protein
        else None,
    )


def _protein_length(transcript: Transcript) -> int | None:
    """Three letters per amino acid, without the stop codon."""
    return len(transcript.coding_sequence) // 3 - 1 if transcript.coding_sequence else None


async def list_variants(
    session: AsyncSession,
    releases: Releases,
    name: str,
    wanted: VariantFilter,
    condition: str | None,
    cursor: str | None,
    limit: int,
) -> GeneVariantPage:
    gene = await _find_gene(session, name)
    after = _read_cursor(cursor) if cursor else None
    if condition:
        found = await find_condition(session, condition)
        if found is None:
            raise NotFoundError(
                f"ClinVar has no condition called {condition}.", code="condition_not_found"
            )
        wanted = VariantFilter(
            wanted.consequences,
            wanted.classifications,
            wanted.min_stars,
            wanted.first_position,
            wanted.last_position,
            found.id,
        )
    transcript = await repository.find_main_transcript(session, gene.id)
    rows: list[VariantRow] = []
    if transcript:
        # One more than asked for tells us whether there is a next page.
        rows = await repository.list_variants(session, transcript.id, wanted, after, limit + 1)
    page = rows[:limit]
    return GeneVariantPage(
        variants=[_describe_variant(row) for row in page],
        next_cursor=_write_cursor(page[-1]) if len(rows) > limit else None,
        sources=releases.refs(*_VARIANT_SOURCES),
    )


def _describe_variant(row: VariantRow) -> GeneVariant:
    variant, effect, record = row
    return GeneVariant(
        id=variant.public_id,
        kind=variant.kind,
        rsid=f"rs{variant.rsid}" if variant.rsid else None,
        hgvs_c=effect.hgvs_c,
        hgvs_p=effect.hgvs_p,
        consequence=effect.consequence,
        protein_position=effect.protein_position,
        protein_change_check=ProteinChangeCheck.of(effect.recalculation_agrees),
        germline=ClinvarSummary.of(record),
    )


def _write_cursor(row: VariantRow) -> str:
    position = row[1].protein_position
    text = f"{'-' if position is None else position}:{row[1].variant_id}"
    return base64.urlsafe_b64encode(text.encode()).decode().rstrip("=")


def _read_cursor(cursor: str) -> Cursor:
    try:
        text = base64.urlsafe_b64decode(cursor + "=" * (-len(cursor) % 4)).decode()
    except (binascii.Error, ValueError):
        text = ""
    match = _CURSOR.fullmatch(text)
    if not match or max(int(part) for part in match.groups() if part != "-") > 2**31 - 1:
        raise InvalidInputError("This page link is not valid. Start from the first page.")
    position, variant_id = match.groups()
    return Cursor(None if position == "-" else int(position), int(variant_id))


async def get_variant_map(
    session: AsyncSession, releases: Releases, cache: Cache, name: str
) -> str:
    """Returns finished JSON: the largest genes have more than 40,000 variants."""
    gene = await _find_gene(session, name)

    async def make() -> str:
        return (await _make_variant_map(session, releases, gene)).model_dump_json(by_alias=True)

    return await cache.get_or_make(f"map:{releases.fingerprint}:{gene.id}", _ONE_DAY, make)


async def _make_variant_map(session: AsyncSession, releases: Releases, gene: Gene) -> VariantMap:
    transcript = await repository.find_main_transcript(session, gene.id)
    rows = await repository.count_for_map(session, transcript.id) if transcript else []
    points = []
    by_consequence: Counter[str] = Counter()
    by_classification: Counter[str] = Counter()
    for row in rows:
        by_consequence[row.consequence.value] += row.count
        by_classification[row.group.value if row.group else "none"] += row.count
        if row.protein_position is not None:
            points.append(
                (
                    row.protein_position,
                    _CONSEQUENCES.index(row.consequence),
                    _CLASSIFICATIONS.index(row.group) if row.group else _NONE,
                    _NONE if row.stars is None else row.stars,
                    row.count,
                )
            )
    return VariantMap(
        protein_length=_protein_length(transcript) if transcript else None,
        consequences=[item.value for item in _CONSEQUENCES],
        classifications=[item.value for item in _CLASSIFICATIONS],
        points=points,
        total=by_consequence.total(),
        by_consequence=dict(by_consequence.most_common()),
        by_classification=dict(by_classification.most_common()),
        sources=releases.refs(*_VARIANT_SOURCES),
    )
