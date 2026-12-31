"""SQL for the search box. Every query must stay fast enough to run while someone types."""

from collections import defaultdict
from collections.abc import Collection, Iterable, Sequence

from sqlalchemy import ColumnElement, and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import InstrumentedAttribute

from app.modules.genes.models import Gene, GeneAlias, Transcript
from app.modules.proteins.models import Protein, ProteinFeature
from app.modules.variants.models import (
    ClinvarKind,
    ClinvarRecord,
    Condition,
    ConditionGene,
    Variant,
    VariantConsequence,
)

_PROTEIN_CODING = Gene.locus_group == "protein-coding gene"
# Parts that are cut off the start of a protein. Older papers count from what is left.
_CUT_OFF_PARTS = ("Signal", "Transit peptide", "Propeptide")


def _pattern(text: str) -> str:
    return text.replace("\\", "\\\\").replace("%", r"\%").replace("_", r"\_")


def _has_all_words(column: InstrumentedAttribute[str], text: str) -> ColumnElement[bool]:
    return and_(*(column.ilike(f"%{_pattern(word)}%") for word in text.split()))


async def find_genes_by_alias(session: AsyncSession, text: str) -> Sequence[tuple[Gene, GeneAlias]]:
    rows = await session.execute(
        select(Gene, GeneAlias)
        .join(GeneAlias, GeneAlias.gene_id == Gene.id)
        .where(func.upper(GeneAlias.alias) == text.upper())
        .order_by(_PROTEIN_CODING.desc(), GeneAlias.kind.desc(), Gene.symbol)
        .limit(5)
    )
    return [(row[0], row[1]) for row in rows]


async def find_genes_by_text(session: AsyncSession, text: str, limit: int) -> Sequence[Gene]:
    """Symbols that begin with the text, then names that contain all its words.

    Well-studied genes come first: for "HB", people more often mean HBB than HBM.
    """
    variants = (
        select(func.sum(ConditionGene.variant_count))
        .where(ConditionGene.gene_id == Gene.id)
        .scalar_subquery()
    )
    starts_with = Gene.symbol.ilike(f"{_pattern(text)}%")
    rows = await session.scalars(
        select(Gene)
        .where(or_(starts_with, _has_all_words(Gene.name, text)))
        .order_by(
            starts_with.desc(),
            (func.lower(Gene.name) == text.lower()).desc(),
            func.coalesce(variants, 0).desc(),
            _PROTEIN_CODING.desc(),
            func.length(Gene.symbol),
            Gene.symbol,
        )
        .limit(limit)
    )
    return rows.all()


async def find_similar_genes(session: AsyncSession, text: str, limit: int) -> Sequence[Gene]:
    """For misspelled symbols. Two swapped letters, as in BRAC1, are the most common mistake."""
    letters = text.upper()
    swapped = [
        letters[:index] + letters[index + 1] + letters[index] + letters[index + 2 :]
        for index in range(len(letters) - 1)
    ]
    is_swapped = func.upper(Gene.symbol).in_(swapped)
    rows = await session.scalars(
        select(Gene)
        .where(or_(is_swapped, Gene.symbol.op("%")(text)))
        .order_by(
            is_swapped.desc(), Gene.symbol.op("<->")(text), _PROTEIN_CODING.desc(), Gene.symbol
        )
        .limit(limit)
    )
    return rows.all()


async def find_conditions_by_text(
    session: AsyncSession, text: str, limit: int
) -> Sequence[Condition]:
    """Names that contain all the words. Those with the most variants come first."""
    variants = (
        select(func.sum(ConditionGene.variant_count))
        .where(ConditionGene.condition_id == Condition.id)
        .scalar_subquery()
    )
    rows = await session.scalars(
        select(Condition)
        .where(_has_all_words(Condition.name, text))
        .order_by(
            (func.lower(Condition.name) == text.lower()).desc(),
            Condition.name.ilike(f"{_pattern(text)}%").desc(),
            func.coalesce(variants, 0).desc(),
            Condition.name,
        )
        .limit(limit)
    )
    return rows.all()


async def find_similar_conditions(
    session: AsyncSession, text: str, limit: int
) -> Sequence[Condition]:
    """For misspelled names, such as "sikle cell"."""
    rows = await session.scalars(
        select(Condition)
        .where(Condition.name.op("%>")(text))
        .order_by(Condition.name.op("<->>")(text), func.length(Condition.name), Condition.name)
        .limit(limit)
    )
    return rows.all()


async def find_top_genes(
    session: AsyncSession, condition_ids: Iterable[int]
) -> dict[int, list[str]]:
    """Gene symbols per condition, the most reported first."""
    rows = await session.execute(
        select(ConditionGene.condition_id, Gene.symbol)
        .join(Gene, Gene.id == ConditionGene.gene_id)
        .where(ConditionGene.condition_id.in_(list(condition_ids)))
        .order_by(ConditionGene.variant_count.desc(), Gene.symbol)
    )
    symbols = defaultdict(list)
    for condition_id, symbol in rows:
        symbols[condition_id].append(symbol)
    return symbols


async def find_proteins_by_name(session: AsyncSession, text: str, limit: int) -> Sequence[Protein]:
    rows = await session.scalars(
        select(Protein)
        .where(_has_all_words(Protein.name, text))
        .order_by(func.length(Protein.name), Protein.accession)
        .limit(limit)
    )
    return rows.all()


async def find_protein_changes(
    session: AsyncSession, transcript_id: int, position: int, name: str, limit: int
) -> Sequence[tuple[Variant, VariantConsequence]]:
    """Different letter changes can cause the same protein change. The best reviewed come first."""
    rows = await session.execute(
        select(Variant, VariantConsequence)
        .join(VariantConsequence, VariantConsequence.variant_id == Variant.id)
        .outerjoin(
            ClinvarRecord,
            and_(
                ClinvarRecord.variant_id == Variant.id,
                ClinvarRecord.kind == ClinvarKind.GERMLINE,
            ),
        )
        .where(
            VariantConsequence.transcript_id == transcript_id,
            VariantConsequence.protein_position == position,
            VariantConsequence.hgvs_p == name,
        )
        .order_by(
            func.coalesce(ClinvarRecord.stars, -1).desc(),
            func.coalesce(ClinvarRecord.submitter_count, 0).desc(),
            Variant.position,
            Variant.alt,
        )
        .limit(limit)
    )
    return [(row[0], row[1]) for row in rows]


async def find_transcript(session: AsyncSession, accession: str) -> tuple[Transcript, Gene] | None:
    """By RefSeq or Ensembl accession. The version may differ from ours."""
    pattern = _pattern(accession.split(".")[0]) + ".%"
    column = Transcript.ensembl_id if accession.startswith("ENST") else Transcript.refseq_id
    row = (
        await session.execute(
            select(Transcript, Gene)
            .join(Gene, Gene.id == Transcript.gene_id)
            .where(column.like(pattern))
        )
    ).first()
    return (row[0], row[1]) if row else None


async def find_dna_changes(
    session: AsyncSession,
    transcript_id: int,
    names: Collection[str],
    public_id: str | None,
    limit: int,
) -> Sequence[tuple[Variant, VariantConsequence]]:
    """By their place on the chromosome, which is quick, or else by their name."""
    query = (
        select(Variant, VariantConsequence)
        .join(VariantConsequence, VariantConsequence.variant_id == Variant.id)
        .where(VariantConsequence.transcript_id == transcript_id)
        .order_by(Variant.position, Variant.alt)
        .limit(limit)
    )
    conditions = []
    if public_id:
        conditions.append(Variant.public_id == public_id)
    if names:
        conditions.append(VariantConsequence.hgvs_c.in_(names))
    for condition in conditions:
        if rows := (await session.execute(query.where(condition))).all():
            return [(row[0], row[1]) for row in rows]
    return []


async def find_cut_off_ends(session: AsyncSession, protein_id: int) -> list[int]:
    """Where the parts end that are removed from the start of the protein."""
    rows = await session.execute(
        select(ProteinFeature.start_position, ProteinFeature.end_position)
        .where(
            ProteinFeature.protein_id == protein_id,
            ProteinFeature.kind.in_(_CUT_OFF_PARTS),
        )
        .order_by(ProteinFeature.start_position)
    )
    ends: list[int] = []
    for start, end in rows:
        if end is None or start != (ends[-1] + 1 if ends else 1):
            break
        ends.append(end)
    return ends
