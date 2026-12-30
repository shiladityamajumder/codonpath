"""Genes, their other names, reference transcripts and exons.

All positions are on GRCh38, count from 1 and include both ends.
"""

from enum import StrEnum

from sqlalchemy import CheckConstraint, ForeignKey, Identity, Index, SmallInteger, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import CHROMOSOMES, one_of


class Gene(Base):
    __tablename__ = "gene"

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    hgnc_id: Mapped[str] = mapped_column(unique=True)
    symbol: Mapped[str]
    name: Mapped[str]
    locus_group: Mapped[str]
    cytogenetic_location: Mapped[str | None]
    # Not unique: HGNC gives the same Ensembl ID to two genes in four cases.
    ensembl_id: Mapped[str | None] = mapped_column(index=True)
    ncbi_id: Mapped[int | None] = mapped_column(unique=True)
    release_id: Mapped[int] = mapped_column(ForeignKey("data_release.id"))


# People type "hbb" as often as "HBB", so symbols are matched without regard to case.
Index("uq_gene_symbol_upper", func.upper(Gene.symbol), unique=True)
# Trigram indexes find partial and slightly misspelled text for the search box.
Index(
    "ix_gene_symbol_trigram",
    Gene.symbol,
    postgresql_using="gin",
    postgresql_ops={"symbol": "gin_trgm_ops"},
)
Index(
    "ix_gene_name_trigram",
    Gene.name,
    postgresql_using="gin",
    postgresql_ops={"name": "gin_trgm_ops"},
)


class AliasKind(StrEnum):
    PREVIOUS = "previous"
    ALTERNATIVE = "alternative"


class GeneAlias(Base):
    """An older or alternative symbol. It may also be the official symbol of a different gene."""

    __tablename__ = "gene_alias"

    gene_id: Mapped[int] = mapped_column(
        ForeignKey("gene.id", ondelete="CASCADE"), primary_key=True
    )
    alias: Mapped[str] = mapped_column(primary_key=True)
    kind: Mapped[AliasKind] = mapped_column(one_of(AliasKind, "kind"))


Index("ix_gene_alias_alias_upper", func.upper(GeneAlias.alias))
Index(
    "ix_gene_alias_alias_trigram",
    GeneAlias.alias,
    postgresql_using="gin",
    postgresql_ops={"alias": "gin_trgm_ops"},
)


class ManeStatus(StrEnum):
    SELECT = "select"
    PLUS_CLINICAL = "plus_clinical"


class Transcript(Base):
    """A MANE transcript: the version of a gene that NCBI and Ensembl agree to use.

    The position is empty for genes such as ABO, whose agreed transcript does not match the main
    chromosome sequence. The coding columns are empty for genes that do not make a protein.
    """

    __tablename__ = "transcript"
    __table_args__ = (
        CheckConstraint(
            "num_nonnulls(chromosome, start_position, end_position, strand) IN (0, 4)",
            name="position_complete_or_absent",
        ),
        CheckConstraint("start_position BETWEEN 1 AND end_position", name="start_before_end"),
        CheckConstraint("strand IN (-1, 1)", name="strand"),
        CheckConstraint(
            "num_nonnulls(coding_start, coding_end) = 0"
            " OR num_nonnulls(coding_start, coding_end, start_position) = 3",
            name="coding_complete_or_absent",
        ),
        CheckConstraint(
            "start_position <= coding_start AND coding_start <= coding_end"
            " AND coding_end <= end_position",
            name="coding_inside_transcript",
        ),
        Index(
            "uq_transcript_one_select_per_gene",
            "gene_id",
            unique=True,
            postgresql_where="mane_status = 'select'",
        ),
        Index("ix_transcript_gene_id", "gene_id"),
    )

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    gene_id: Mapped[int] = mapped_column(ForeignKey("gene.id", ondelete="CASCADE"))
    mane_status: Mapped[ManeStatus] = mapped_column(one_of(ManeStatus, "mane_status"))

    # With version, for example NM_000518.5. The version matters: positions can move between them.
    refseq_id: Mapped[str] = mapped_column(unique=True)
    ensembl_id: Mapped[str] = mapped_column(unique=True)
    refseq_protein_id: Mapped[str | None]
    ensembl_protein_id: Mapped[str | None]

    chromosome: Mapped[str | None] = mapped_column(one_of(CHROMOSOMES, "chromosome"))
    start_position: Mapped[int | None]
    end_position: Mapped[int | None]
    strand: Mapped[int | None] = mapped_column(SmallInteger)

    # Lowest and highest chromosome positions, whichever direction the gene is read in.
    coding_start: Mapped[int | None]
    coding_end: Mapped[int | None]
    # In reading direction, from the start codon to the stop codon.
    coding_sequence: Mapped[str | None]

    release_id: Mapped[int] = mapped_column(ForeignKey("data_release.id"))


class Exon(Base):
    __tablename__ = "exon"
    __table_args__ = (
        CheckConstraint("number >= 1", name="number_from_one"),
        CheckConstraint("start_position BETWEEN 1 AND end_position", name="start_before_end"),
    )

    transcript_id: Mapped[int] = mapped_column(
        ForeignKey("transcript.id", ondelete="CASCADE"), primary_key=True
    )
    # Counted in reading direction, so exon 1 is always the first one read.
    number: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    start_position: Mapped[int]
    end_position: Mapped[int]
