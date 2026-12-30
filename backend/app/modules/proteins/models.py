"""Proteins, their features and predicted structures. Residue positions count from 1."""

from typing import Any

from sqlalchemy import CheckConstraint, Computed, ForeignKey, Identity, Index, Numeric
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Protein(Base):
    __tablename__ = "protein"

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    accession: Mapped[str] = mapped_column(unique=True)
    entry_name: Mapped[str]
    name: Mapped[str]
    function_text: Mapped[str | None]
    sequence: Mapped[str]
    length: Mapped[int] = mapped_column(Computed("length(sequence)", persisted=True))
    mass_da: Mapped[int]
    release_id: Mapped[int] = mapped_column(ForeignKey("data_release.id"))


Index(
    "ix_protein_name_trigram",
    Protein.name,
    postgresql_using="gin",
    postgresql_ops={"name": "gin_trgm_ops"},
)


class ProteinLink(Base):
    """Connects a transcript to the UniProt protein it makes.

    A variant may only be drawn on the protein or its 3D structure when `sequence_identical` is
    true. Otherwise the position could point to the wrong residue.
    """

    __tablename__ = "protein_link"

    transcript_id: Mapped[int] = mapped_column(
        ForeignKey("transcript.id", ondelete="CASCADE"), primary_key=True
    )
    protein_id: Mapped[int] = mapped_column(
        ForeignKey("protein.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    sequence_identical: Mapped[bool]


class ProteinFeature(Base):
    """A domain, active site or other annotated region from UniProt."""

    __tablename__ = "protein_feature"
    __table_args__ = (
        CheckConstraint("start_position BETWEEN 1 AND end_position", name="start_before_end"),
    )

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    protein_id: Mapped[int] = mapped_column(
        ForeignKey("protein.id", ondelete="CASCADE"), index=True
    )
    # UniProt's own wording, for example "Domain" or "Binding site".
    kind: Mapped[str]
    # Empty when UniProt does not know where the feature starts or ends.
    start_position: Mapped[int | None]
    end_position: Mapped[int | None]
    description: Mapped[str | None]
    evidence: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, server_default="[]")


class Structure(Base):
    """A predicted 3D model. The files stay at AlphaFold DB; we store only their addresses."""

    __tablename__ = "structure"
    __table_args__ = (
        CheckConstraint("start_position BETWEEN 1 AND end_position", name="start_before_end"),
        CheckConstraint("mean_confidence BETWEEN 0 AND 100", name="mean_confidence"),
    )

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    protein_id: Mapped[int] = mapped_column(
        ForeignKey("protein.id", ondelete="CASCADE"), index=True
    )
    model_id: Mapped[str] = mapped_column(unique=True)
    model_version: Mapped[int]
    model_url: Mapped[str]
    confidence_url: Mapped[str | None]
    aligned_error_url: Mapped[str | None]
    mean_confidence: Mapped[float] = mapped_column(Numeric(5, 2, asdecimal=False))
    start_position: Mapped[int]
    end_position: Mapped[int]
    release_id: Mapped[int] = mapped_column(ForeignKey("data_release.id"))
