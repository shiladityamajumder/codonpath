"""Valid rows to build tests from. Each test changes only the part it is about."""

from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import DataRelease, Gene, Protein, Transcript, Variant


async def save[Row](session: AsyncSession, row: Row) -> Row:
    session.add(row)
    await session.flush()
    return row


def release(**changes: Any) -> DataRelease:
    values = {"source": "clinvar", "version": "2026-12-28", "status": "current", "file_url": "x"}
    return DataRelease(**(values | changes))


def gene(release_id: int, **changes: Any) -> Gene:
    values = {
        "hgnc_id": "HGNC:4827",
        "symbol": "HBB",
        "name": "hemoglobin subunit beta",
        "locus_group": "protein-coding gene",
    }
    return Gene(release_id=release_id, **(values | changes))


def transcript(release_id: int, gene_id: int, **changes: Any) -> Transcript:
    """The HBB reference transcript, which is read on the reverse strand."""
    values = {
        "mane_status": "select",
        "refseq_id": "NM_000518.5",
        "ensembl_id": "ENST00000335295.4",
        "chromosome": "11",
        "start_position": 5225464,
        "end_position": 5227071,
        "strand": -1,
        "coding_start": 5225598,
        "coding_end": 5227021,
    }
    return Transcript(release_id=release_id, gene_id=gene_id, **(values | changes))


def protein(release_id: int, **changes: Any) -> Protein:
    values = {
        "accession": "P68871",
        "entry_name": "HBB_HUMAN",
        "name": "Hemoglobin subunit beta",
        "sequence": "MVHLTPEEK",
        "mass_da": 15998,
    }
    return Protein(release_id=release_id, **(values | changes))


def variant(release_id: int, **changes: Any) -> Variant:
    """The sickle-cell variant."""
    values = {
        "chromosome": "11",
        "position": 5227002,
        "ref": "T",
        "alt": "A",
        "kind": "single_nucleotide",
        "rsid": 334,
        "clinvar_id": 15333,
    }
    return Variant(release_id=release_id, **(values | changes))
