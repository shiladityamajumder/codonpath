"""Variants, what they change, and what ClinVar says about them."""

from datetime import date
from enum import StrEnum

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Computed,
    ForeignKey,
    ForeignKeyConstraint,
    Identity,
    Index,
    SmallInteger,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import CHROMOSOMES, one_of
from app.science.consequence import Consequence


class VariantKind(StrEnum):
    SINGLE_NUCLEOTIDE = "single_nucleotide"
    DELETION = "deletion"
    INSERTION = "insertion"
    DUPLICATION = "duplication"
    INDEL = "indel"
    MICROSATELLITE = "microsatellite"
    INVERSION = "inversion"
    OTHER = "other"


# Most IDs are readable: 11-5227002-T-A. Some variants have alleles thousands of letters long,
# which would not fit in an index or a web address, so long ones use a fingerprint instead.
_PUBLIC_ID = """
chromosome || '-' || position::text || '-' ||
CASE WHEN length(ref) + length(alt) <= 60 THEN ref || '-' || alt ELSE md5(ref || '-' || alt) END
"""


class Variant(Base):
    """One DNA change on GRCh38. An rsID with three alternatives is three variants."""

    __tablename__ = "variant"
    __table_args__ = (
        CheckConstraint("position >= 1", name="position_from_one"),
        CheckConstraint("ref ~ '^[ACGT]+$' AND alt ~ '^[ACGT]+$'", name="alleles_are_dna"),
        CheckConstraint("ref <> alt", name="alleles_differ"),
        Index("ix_variant_rsid", "rsid", postgresql_where="rsid IS NOT NULL"),
        Index("ix_variant_clinvar_id", "clinvar_id", postgresql_where="clinvar_id IS NOT NULL"),
    )

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    # Built by the database from the four columns below, so it can never disagree with them.
    public_id: Mapped[str] = mapped_column(Computed(_PUBLIC_ID, persisted=True), unique=True)
    chromosome: Mapped[str] = mapped_column(one_of(CHROMOSOMES, "chromosome"))
    position: Mapped[int]
    # Written as in a VCF file: a deletion or insertion includes the unchanged letter before it.
    ref: Mapped[str]
    alt: Mapped[str]
    kind: Mapped[VariantKind] = mapped_column(one_of(VariantKind, "kind"))

    # The number only: 334 for rs334. Recent rsIDs are too large for a 32-bit integer.
    rsid: Mapped[int | None] = mapped_column(BigInteger)
    # Not unique: a variant in the region shared by X and Y has one ClinVar ID and two positions.
    clinvar_id: Mapped[int | None]
    release_id: Mapped[int] = mapped_column(ForeignKey("data_release.id"))


class VariantConsequence(Base):
    """What a variant does to one reference transcript."""

    __tablename__ = "variant_consequence"
    __table_args__ = (
        CheckConstraint("protein_position >= 1", name="protein_position_from_one"),
        # Lists a gene's variants in protein order, and finds a change such as HBB E7V.
        Index(
            "ix_variant_consequence_transcript_position",
            "transcript_id",
            "protein_position",
            "variant_id",
        ),
    )

    variant_id: Mapped[int] = mapped_column(
        ForeignKey("variant.id", ondelete="CASCADE"), primary_key=True
    )
    transcript_id: Mapped[int] = mapped_column(
        ForeignKey("transcript.id", ondelete="CASCADE"), primary_key=True
    )
    consequence: Mapped[Consequence] = mapped_column(one_of(Consequence, "consequence"))
    # Without the transcript name, which comes from the transcript: c.20A>T and p.Glu7Val.
    hgvs_c: Mapped[str | None]
    hgvs_p: Mapped[str | None]
    ref_codon: Mapped[str | None]
    alt_codon: Mapped[str | None]
    # One-letter codes, with * for stop.
    ref_amino_acid: Mapped[str | None]
    alt_amino_acid: Mapped[str | None]
    protein_position: Mapped[int | None]
    # Did our own calculation reach the same protein change as ClinVar? Empty if not calculated.
    # When false, the page must not present the protein change as fact.
    recalculation_agrees: Mapped[bool | None]


class ClinvarKind(StrEnum):
    """ClinVar answers three separate questions. Their answers must never be mixed."""

    GERMLINE = "germline"
    SOMATIC_IMPACT = "somatic_impact"
    ONCOGENICITY = "oncogenicity"


class ClassificationGroup(StrEnum):
    """Coarse groups for filters and colours. Not a classification of our own."""

    PATHOGENIC = "pathogenic"
    UNCERTAIN = "uncertain"
    BENIGN = "benign"
    CONFLICTING = "conflicting"
    OTHER = "other"


class ClinvarRecord(Base):
    __tablename__ = "clinvar_record"
    __table_args__ = (CheckConstraint("stars BETWEEN 0 AND 4", name="stars"),)

    variant_id: Mapped[int] = mapped_column(
        ForeignKey("variant.id", ondelete="CASCADE"), primary_key=True
    )
    kind: Mapped[ClinvarKind] = mapped_column(one_of(ClinvarKind, "kind"), primary_key=True)
    # ClinVar's exact words. There are more than 100 different phrases, and new ones appear.
    classification: Mapped[str]
    classification_group: Mapped[ClassificationGroup] = mapped_column(
        one_of(ClassificationGroup, "classification_group")
    )
    review_status: Mapped[str]
    stars: Mapped[int] = mapped_column(SmallInteger)
    submitter_count: Mapped[int | None]
    last_evaluated: Mapped[date | None]
    release_id: Mapped[int] = mapped_column(ForeignKey("data_release.id"))


class Condition(Base):
    """A disease or trait named in ClinVar."""

    __tablename__ = "condition"
    __table_args__ = (
        Index(
            "uq_condition_name_medgen_id",
            "name",
            "medgen_id",
            unique=True,
            postgresql_nulls_not_distinct=True,
        ),
        # Students search for "sickle cell", not for rs334.
        Index(
            "ix_condition_name_trigram",
            "name",
            postgresql_using="gin",
            postgresql_ops={"name": "gin_trgm_ops"},
        ),
    )

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    name: Mapped[str]
    medgen_id: Mapped[str | None]
    mondo_id: Mapped[str | None]


class ClinvarRecordCondition(Base):
    __tablename__ = "clinvar_record_condition"
    __table_args__ = (
        ForeignKeyConstraint(
            ["variant_id", "kind"],
            ["clinvar_record.variant_id", "clinvar_record.kind"],
            ondelete="CASCADE",
        ),
    )

    variant_id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[ClinvarKind] = mapped_column(one_of(ClinvarKind, "kind"), primary_key=True)
    condition_id: Mapped[int] = mapped_column(ForeignKey("condition.id"), primary_key=True)


class ConditionGene(Base):
    """How many variants of a gene are reported for a condition.

    This can be counted from the tables above, but takes almost a second for common conditions. The
    loader counts it once instead.
    """

    __tablename__ = "condition_gene"

    condition_id: Mapped[int] = mapped_column(
        ForeignKey("condition.id", ondelete="CASCADE"), primary_key=True
    )
    gene_id: Mapped[int] = mapped_column(
        ForeignKey("gene.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    variant_count: Mapped[int]
    # Reported as pathogenic or likely pathogenic when inherited.
    pathogenic_count: Mapped[int]


class GeneVariantCount(Base):
    """How many variants the main transcript of a gene has. Genes without any have no row.

    Counting them for all genes takes seconds, so the loader does it once.
    """

    __tablename__ = "gene_variant_count"

    gene_id: Mapped[int] = mapped_column(
        ForeignKey("gene.id", ondelete="CASCADE"), primary_key=True
    )
    variant_count: Mapped[int]
    # Reported as pathogenic or likely pathogenic when inherited.
    pathogenic_count: Mapped[int]
