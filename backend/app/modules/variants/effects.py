"""Describes what a variant does to each reference transcript."""

from collections.abc import Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.genes.models import Exon, Gene, Transcript
from app.modules.genes.repository import find_exons
from app.modules.genes.transcripts import to_model
from app.modules.proteins import repository as proteins_repository
from app.modules.proteins.repository import LinkedProtein
from app.modules.proteins.schemas import feature_info, structure_info
from app.modules.variants.models import (
    Variant,
    VariantConsequence,
)
from app.modules.variants.schemas import (
    AminoAcidInfo,
    CodonInfo,
    Place,
    ProteinChangeCheck,
    Reading,
    Substitution,
    VariantEffect,
    VariantProtein,
)
from app.science.alleles import changed_letters
from app.science.amino_acids import AMINO_ACIDS
from app.science.amino_acids import Substitution as Chemistry
from app.science.consequence import find_effect
from app.science.reading import compare_reading
from app.science.transcript import TranscriptModel


async def describe_effects(
    session: AsyncSession,
    variant: Variant,
    rows: Sequence[tuple[VariantConsequence, Transcript, Gene]],
    exons: dict[int, list[Exon]] | None = None,
) -> list[VariantEffect]:
    transcript_ids = [transcript.id for _, transcript, _ in rows]
    if exons is None:
        exons = await find_exons(session, transcript_ids)
    proteins = await proteins_repository.find_proteins(session, transcript_ids)
    effects = []
    for consequence, transcript, gene in rows:
        model = to_model(transcript, exons.get(transcript.id, []))
        protein = proteins.get(transcript.id)
        removed, added = changed_letters(variant.ref, variant.alt, transcript.strand or 1)
        effects.append(
            VariantEffect(
                gene_symbol=gene.symbol,
                gene_name=gene.name,
                transcript_id=transcript.refseq_id,
                mane_status=transcript.mane_status,
                strand=transcript.strand,
                consequence=consequence.consequence,
                hgvs_c=consequence.hgvs_c,
                hgvs_p=consequence.hgvs_p,
                protein_position=consequence.protein_position,
                protein_change_check=ProteinChangeCheck.of(consequence.recalculation_agrees),
                reading_ref=removed,
                reading_alt=added,
                place=_place(model, variant) if model else None,
                reading=_reading(model, variant, consequence) if model else None,
                substitution=_substitution(consequence),
                protein=await _protein(session, protein, consequence.protein_position)
                if protein
                else None,
            )
        )
    return effects


async def _protein(
    session: AsyncSession, protein: LinkedProtein, position: int | None
) -> VariantProtein:
    features, structure = [], None
    if protein.sequence_identical and position:
        features = [
            feature_info(row)
            for row in await proteins_repository.find_features_at(session, protein.id, position)
        ]
        structure = await proteins_repository.find_structure(session, protein.id)
    return VariantProtein(
        accession=protein.accession,
        name=protein.name,
        length=protein.length,
        can_show_position=protein.sequence_identical,
        features=features,
        structure=structure_info(structure) if structure else None,
    )


def _place(model: TranscriptModel, variant: Variant) -> Place:
    # The letter before an insertion or deletion does not change, so look at the one after it.
    first = variant.position + (len(variant.ref) != len(variant.alt))
    last = max(first, variant.position + len(variant.ref) - 1)
    reading = min(model.reading_position(first), model.reading_position(last))
    index = model.exon_index(reading)
    exon_count = len(model.exons)
    if index < 0 or reading > model.exon_ends[-1]:
        return Place(region="outside", number=None, exon_count=exon_count)
    region = "exon" if reading <= model.exon_ends[index] else "intron"
    return Place.model_validate(
        {"region": region, "number": index + 1, "exon_count": exon_count}, by_name=True
    )


def _reading(
    model: TranscriptModel, variant: Variant, consequence: VariantConsequence
) -> Reading | None:
    """Left out when ClinVar and our own calculation disagree: then we can't draw it as fact."""
    if consequence.recalculation_agrees is False or consequence.hgvs_p is None:
        return None
    effect = find_effect(model, variant.position, variant.ref, variant.alt)
    found = compare_reading(model, effect)
    if found is None:
        return None
    return Reading(
        first_codon=found.first_codon,
        before=[CodonInfo.model_validate(codon) for codon in found.before],
        after=[CodonInfo.model_validate(codon) for codon in found.after],
        length_before=found.length_before,
        length_after=found.length_after,
    )


def _substitution(consequence: VariantConsequence) -> Substitution | None:
    before = AMINO_ACIDS.get(consequence.ref_amino_acid or "")
    after = AMINO_ACIDS.get(consequence.alt_amino_acid or "")
    if before is None or after is None or before is after:
        return None
    chemistry = Chemistry(before, after)
    return Substitution(
        before=AminoAcidInfo.model_validate(before),
        after=AminoAcidInfo.model_validate(after),
        charge_changed=chemistry.charge_changed,
        polarity_changed=chemistry.polarity_changed,
        hydropathy_change=chemistry.hydropathy_change,
        mass_change_da=chemistry.mass_change_da,
    )
