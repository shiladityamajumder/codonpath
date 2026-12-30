"""Finds every letter change that shares one rsID."""

import asyncio
from collections.abc import Sequence

import structlog
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import InvalidInputError, NotFoundError, SourceUnavailableError
from app.modules.sources.models import Source
from app.modules.sources.service import Releases
from app.modules.variants import repository
from app.modules.variants.identifiers import VariantId
from app.modules.variants.models import (
    ClinvarKind,
    Variant,
)
from app.modules.variants.schemas import (
    ClinvarSummary,
    Origin,
    RsidAllele,
    RsidResult,
)
from app.modules.variants.service import get_variant
from app.providers.ensembl import Ensembl

logger = structlog.get_logger(__name__)

# When we already have an answer, visitors should not wait long for a more complete one.
_PATIENCE_SECONDS = 3


async def get_rsid(
    session: AsyncSession, releases: Releases, ensembl: Ensembl, rsid: int
) -> RsidResult:
    """Every change with this rsID: those in ClinVar, and others that Ensembl knows."""
    loaded = list(await repository.find_by_rsid(session, rsid))
    # Give the connection back: Ensembl can take seconds, and others need it.
    await session.close()
    extra: list[VariantId] = []
    complete = True
    try:
        async with asyncio.timeout(_PATIENCE_SECONDS if loaded else None):
            extra = [
                VariantId(allele.chromosome, allele.position, allele.ref, allele.alt)
                for allele in await ensembl.find_alleles(rsid)
            ]
    except (SourceUnavailableError, TimeoutError) as error:
        if not loaded:
            raise
        logger.warning("live_lookup_failed", rsid=rsid, error=type(error).__name__)
        complete = False
    if loaded:
        # Ensembl and ClinVar may place the same deletion or insertion at different letters. Only
        # single letters can be compared safely, so only those are added.
        extra = [allele for allele in extra if len(allele.ref or "") == len(allele.alt or "") == 1]
    elif extra:
        # ClinVar may have the variant without knowing its rsID.
        loaded = list(await repository.find_variants(session, map(str, extra)))
    if not loaded and not extra:
        raise NotFoundError(f"rs{rsid} is not known in human DNA.", code="rsid_not_found")

    known = {variant.public_id for variant in loaded}
    return RsidResult(
        rsid=f"rs{rsid}",
        alleles=[
            *await _describe_alleles(session, loaded),
            *[
                await _describe_unreported(session, releases, allele)
                for allele in extra
                if str(allele) not in known
            ],
        ],
        live_lookup="done" if complete else "unavailable",
        sources=releases.refs(Source.CLINVAR, Source.MANE, Source.HGNC),
    )


async def _describe_unreported(
    session: AsyncSession, releases: Releases, allele: VariantId
) -> RsidAllele:
    origin, symbol, protein_change = Origin.ENSEMBL, None, None
    try:
        effect = (await get_variant(session, releases, str(allele))).effects[0]
    except (NotFoundError, InvalidInputError):
        pass
    else:
        origin, symbol, protein_change = Origin.CALCULATED, effect.gene_symbol, effect.hgvs_p
    return RsidAllele(
        id=str(allele),
        ref=allele.ref or "",
        alt=allele.alt or "",
        origin=origin,
        gene_symbol=symbol,
        hgvs_p=protein_change,
        germline=None,
    )


async def _describe_alleles(session: AsyncSession, variants: Sequence[Variant]) -> list[RsidAllele]:
    ids = [variant.id for variant in variants]
    effects = await repository.find_main_effects(session, ids)
    records = await repository.find_clinvar_records(session, ids, ClinvarKind.GERMLINE)
    germline = {record.variant_id: record for record in records}
    alleles = []
    for variant in variants:
        symbol, effect = effects.get(variant.id, (None, None))
        alleles.append(
            RsidAllele(
                id=variant.public_id,
                ref=variant.ref,
                alt=variant.alt,
                origin=Origin.CLINVAR,
                gene_symbol=symbol,
                hgvs_p=effect.hgvs_p if effect else None,
                germline=ClinvarSummary.of(germline.get(variant.id)),
            )
        )
    return alleles
