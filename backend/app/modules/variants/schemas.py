"""API shapes for variants."""

from datetime import date
from enum import StrEnum
from typing import Literal, Self

from app.core.schemas import APIModel
from app.modules.genes.models import ManeStatus
from app.modules.proteins.schemas import FeatureInfo, StructureInfo
from app.modules.sources.schemas import SourceRef
from app.modules.variants.models import (
    ClassificationGroup,
    ClinvarKind,
    ClinvarRecord,
    Condition,
    VariantKind,
)
from app.science.amino_acids import Charge
from app.science.consequence import Consequence


class Origin(StrEnum):
    CLINVAR = "clinvar"
    # Not reported in ClinVar. We only calculated what the change would do.
    CALCULATED = "calculated"
    # Known to Ensembl, but outside the coding sequences in which we can calculate.
    ENSEMBL = "ensembl"


class ProteinChangeCheck(StrEnum):
    """Did our own calculation reach the protein change that ClinVar states?"""

    MATCHES = "matches"
    # Show the change as "not confirmed", never as fact.
    DIFFERS = "differs"
    NOT_CHECKED = "not_checked"

    @classmethod
    def of(cls, agrees: bool | None) -> Self:
        return cls("not_checked" if agrees is None else "matches" if agrees else "differs")


class ConditionRef(APIModel):
    # Use it in /conditions/{key}.
    key: str
    name: str
    medgen_id: str | None
    mondo_id: str | None

    @classmethod
    def of(cls, condition: Condition) -> Self:
        return cls(
            key=condition.medgen_id or condition.name,
            name=condition.name,
            medgen_id=condition.medgen_id,
            mondo_id=condition.mondo_id,
        )


class ClinvarAnswer(APIModel):
    """What ClinVar says. The three kinds answer different questions and must not be mixed."""

    kind: ClinvarKind
    # ClinVar's exact words. `group` is only for colours and filters.
    classification: str
    group: ClassificationGroup
    review_status: str
    stars: int
    submitter_count: int | None
    last_evaluated: date | None
    conditions: list[ConditionRef]


class AminoAcidInfo(APIModel):
    code: str
    three_letter: str
    name: str
    side_chain: str
    charge: Charge
    is_polar: bool
    hydropathy: float
    mass_da: float


class Substitution(APIModel):
    """Chemistry of the two amino acids. It does not show whether the change is harmful."""

    before: AminoAcidInfo
    after: AminoAcidInfo
    charge_changed: bool
    polarity_changed: bool
    hydropathy_change: float
    mass_change_da: float


class CodonInfo(APIModel):
    letters: str
    # One-letter code, with * for stop.
    amino_acid: str


class Reading(APIModel):
    """The codons around the change, in reading direction, and the length of the protein.

    Both lists start at codon `first_codon`. `length_after` is empty when it cannot be known.
    """

    first_codon: int
    before: list[CodonInfo]
    after: list[CodonInfo]
    length_before: int
    length_after: int | None


class Place(APIModel):
    """Where in the gene the change begins. The number is that of the exon, or of the intron."""

    region: Literal["exon", "intron", "outside"]
    number: int | None
    exon_count: int


class VariantProtein(APIModel):
    accession: str
    name: str
    length: int
    # When false, the position may point to another residue. `features` and `structure` are empty.
    can_show_position: bool
    features: list[FeatureInfo]
    structure: StructureInfo | None


class VariantEffect(APIModel):
    """What the change does to one reference transcript."""

    gene_symbol: str
    gene_name: str
    transcript_id: str
    mane_status: ManeStatus
    strand: int | None
    consequence: Consequence
    hgvs_c: str | None
    hgvs_p: str | None
    protein_position: int | None
    protein_change_check: ProteinChangeCheck
    # Letters taken out and put in, in reading direction. Either can be empty.
    reading_ref: str
    reading_alt: str
    place: Place | None
    reading: Reading | None
    substitution: Substitution | None
    protein: VariantProtein | None


class VariantDetail(APIModel):
    id: str
    genome_build: str = "GRCh38"
    chromosome: str
    position: int
    ref: str
    alt: str
    kind: VariantKind
    rsid: str | None
    clinvar_id: int | None
    origin: Origin
    effects: list[VariantEffect]
    # Empty when ClinVar has no answer. That does not mean the change is harmless.
    clinvar: list[ClinvarAnswer]
    sources: list[SourceRef]


class ClinvarSummary(APIModel):
    classification: str
    group: ClassificationGroup
    stars: int

    @classmethod
    def of(cls, record: ClinvarRecord | None) -> Self | None:
        if record is None:
            return None
        return cls(
            classification=record.classification,
            group=record.classification_group,
            stars=record.stars,
        )


class RsidAllele(APIModel):
    """One letter change that has this rsID."""

    id: str
    ref: str
    alt: str
    # Changes of origin "ensembl" have no page of their own: /variants does not know them.
    origin: Origin
    gene_symbol: str | None
    hgvs_p: str | None
    # ClinVar's answer for the inherited change.
    germline: ClinvarSummary | None


class RsidResult(APIModel):
    rsid: str
    alleles: list[RsidAllele]
    # Were alleles that ClinVar does not have looked up at Ensembl just now?
    live_lookup: Literal["done", "unavailable"]
    sources: list[SourceRef]
