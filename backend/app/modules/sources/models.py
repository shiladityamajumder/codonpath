"""Which version of each public database our data came from."""

from datetime import date, datetime
from enum import StrEnum
from typing import Any

from sqlalchemy import DateTime, Identity, Index, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import one_of


class Source(StrEnum):
    HGNC = "hgnc"
    MANE = "mane"
    UNIPROT = "uniprot"
    ALPHAFOLD = "alphafold"
    CLINVAR = "clinvar"


class ReleaseStatus(StrEnum):
    LOADING = "loading"
    CURRENT = "current"
    RETIRED = "retired"
    FAILED = "failed"


class DataRelease(Base):
    __tablename__ = "data_release"
    __table_args__ = (
        UniqueConstraint("source", "version"),
        Index(
            "uq_data_release_one_current_per_source",
            "source",
            unique=True,
            postgresql_where="status = 'current'",
        ),
    )

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    source: Mapped[Source] = mapped_column(one_of(Source, "source"))
    version: Mapped[str]
    status: Mapped[ReleaseStatus] = mapped_column(one_of(ReleaseStatus, "status"))
    file_url: Mapped[str]
    checksum: Mapped[str | None]
    released_on: Mapped[date | None]
    loaded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    row_count: Mapped[int | None]
    # What the loader checked, what it skipped and why. Shown on the Sources page.
    report: Mapped[dict[str, Any]] = mapped_column(JSONB, server_default="{}")
