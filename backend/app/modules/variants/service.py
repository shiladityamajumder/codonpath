"""Puts together everything we know about a variant."""

from collections.abc import Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import InvalidInputError, NotFoundError
from app.modules.genes.repository import find_exons
from app.modules.genes.transcripts import to_model
from app.modules.sources.models import Source
from app.modules.sources.service import Releases
from app.modules.variants import repository
from app.modules.variants.effects import describe_effects
from app.modules.variants.identifiers import VariantId, read_variant_id
from app.modules.variants.models import (
    ClinvarRecord,
    Condition,
    Variant,
    VariantConsequence,
    VariantKind,
)
from app.modules.variants.schemas import (
    ClinvarAnswer,
    ConditionRef,
    Origin,
    VariantDetail,
)
from app.science.consequence import find_effect

_SOURCES = (Source.CLINVAR, Source.MANE, Source.HGNC, Source.UNIPROT, Source.ALPHAFOLD)


async def get_variant(session: AsyncSession, releases: Releases, text: str) -> VariantDetail:
    wanted = read_variant_id(text)
    names = list(dict.fromkeys((str(wanted), str(wanted.trimmed()))))
    found = {row.public_id: row for row in await repository.find_variants(session, names)}
    variant = next((found[name] for name in names if name in found), None)
    if variant is None:
        return await _calculate(session, releases, wanted.trimmed())

    rows = await repository.find_consequences(session, variant.id)
    records = await repository.find_clinvar_records(session, [variant.id])
    conditions = await repository.find_conditions(session, variant.id)
    return VariantDetail(
        id=variant.public_id,
        chromosome=variant.chromosome,
        position=variant.position,
        ref=variant.ref,
        alt=variant.alt,
        kind=variant.kind,
        rsid=f"rs{variant.rsid}" if variant.rsid else None,
        clinvar_id=variant.clinvar_id,
        origin=Origin.CLINVAR,
        effects=await describe_effects(session, variant, rows),
        clinvar=[_answer(record, conditions.get(record.kind, [])) for record in records],
        sources=releases.refs(*_SOURCES),
    )


async def _calculate(session: AsyncSession, releases: Releases, wanted: VariantId) -> VariantDetail:
    """A change that ClinVar does not have, such as the third form of rs334.

    We only answer when the letters to be replaced are really there. We can check that inside
    coding sequences, because we store those.
    """
    not_found = NotFoundError(f"We have no variant {wanted}.", code="variant_not_found")
    if wanted.ref is None or wanted.alt is None:
        raise not_found
    variant = Variant(
        public_id=str(wanted),
        chromosome=wanted.chromosome,
        position=wanted.position,
        ref=wanted.ref,
        alt=wanted.alt,
        kind=_kind_of(wanted.ref, wanted.alt),
    )
    last = wanted.position + len(wanted.ref) - 1
    transcripts = await repository.find_transcripts_at(
        session, wanted.chromosome, wanted.position, last
    )
    exons = await find_exons(session, [transcript.id for transcript, _ in transcripts])
    rows, confirmed = [], False
    for transcript, gene in transcripts:
        model = to_model(transcript, exons[transcript.id])
        if model is None:
            continue
        effect = find_effect(model, wanted.position, wanted.ref, wanted.alt)
        if effect.reference_matches is False:
            raise InvalidInputError(
                f"The letters {wanted.ref} are not at this place in {gene.symbol} (GRCh38).",
                code="reference_mismatch",
            )
        confirmed = confirmed or effect.reference_matches is True
        if effect.consequence:
            consequence = VariantConsequence(
                transcript_id=transcript.id,
                consequence=effect.consequence,
                hgvs_c=effect.hgvs_c,
                hgvs_p=effect.hgvs_p,
                ref_amino_acid=effect.ref_amino_acid,
                alt_amino_acid=effect.alt_amino_acid,
                protein_position=effect.protein_position,
            )
            rows.append((consequence, transcript, gene))
    if not confirmed or not rows:
        raise not_found
    return VariantDetail(
        id=str(wanted),
        chromosome=wanted.chromosome,
        position=wanted.position,
        ref=wanted.ref,
        alt=wanted.alt,
        kind=variant.kind,
        rsid=None,
        clinvar_id=None,
        origin=Origin.CALCULATED,
        effects=await describe_effects(session, variant, rows, exons),
        clinvar=[],
        sources=releases.refs(*_SOURCES),
    )


def _kind_of(ref: str, alt: str) -> VariantKind:
    if len(ref) == len(alt) == 1:
        return VariantKind.SINGLE_NUCLEOTIDE
    if len(alt) == 1 and ref.startswith(alt):
        return VariantKind.DELETION
    if len(ref) == 1 and alt.startswith(ref):
        return VariantKind.INSERTION
    return VariantKind.INDEL


def _answer(record: ClinvarRecord, conditions: Sequence[Condition]) -> ClinvarAnswer:
    return ClinvarAnswer(
        kind=record.kind,
        classification=record.classification,
        group=record.classification_group,
        review_status=record.review_status,
        stars=record.stars,
        submitter_count=record.submitter_count,
        last_evaluated=record.last_evaluated,
        conditions=[ConditionRef.of(condition) for condition in conditions],
    )
