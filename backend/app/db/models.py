"""Imports every table, so that migrations and foreign keys can see all of them."""

from app.modules.genes.models import Exon, Gene, GeneAlias, Transcript
from app.modules.proteins.models import Protein, ProteinFeature, ProteinLink, Structure
from app.modules.sources.models import DataRelease
from app.modules.variants.models import (
    ClinvarRecord,
    ClinvarRecordCondition,
    Condition,
    ConditionGene,
    GeneVariantCount,
    Variant,
    VariantConsequence,
)

__all__ = [
    "ClinvarRecord",
    "ClinvarRecordCondition",
    "Condition",
    "ConditionGene",
    "DataRelease",
    "Exon",
    "Gene",
    "GeneAlias",
    "GeneVariantCount",
    "Protein",
    "ProteinFeature",
    "ProteinLink",
    "Structure",
    "Transcript",
    "Variant",
    "VariantConsequence",
]
