"""The database itself must refuse wrong data, whatever the loader does."""

from typing import Any

import pytest
from sqlalchemy import delete, func, select, text
from sqlalchemy.exc import DBAPIError, IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    ClinvarRecord,
    ClinvarRecordCondition,
    Condition,
    Exon,
    GeneAlias,
    ProteinFeature,
    Structure,
    Variant,
    VariantConsequence,
)
from tests.integration import factories as make
from tests.integration.factories import save

pytestmark = pytest.mark.integration


@pytest.fixture
async def release_id(session: AsyncSession) -> int:
    return (await save(session, make.release())).id


async def test_variant_gets_a_readable_id(session: AsyncSession, release_id: int):
    variant = await save(session, make.variant(release_id))
    assert variant.public_id == "11-5227002-T-A"


async def test_alleles_of_one_rsid_are_separate_variants(session: AsyncSession, release_id: int):
    await save(session, make.variant(release_id))
    await save(session, make.variant(release_id, alt="G", clinvar_id=15175))

    found = await session.scalars(select(Variant.public_id).where(Variant.rsid == 334))
    assert set(found) == {"11-5227002-T-A", "11-5227002-T-G"}


async def test_the_same_change_cannot_be_stored_twice(session: AsyncSession, release_id: int):
    await save(session, make.variant(release_id))
    with pytest.raises(IntegrityError, match="uq_variant_public_id"):
        await save(session, make.variant(release_id, clinvar_id=1))


async def test_very_long_alleles_are_stored_and_still_unique(
    session: AsyncSession, release_id: int
):
    """The longest allele in ClinVar has 9,983 letters. PostgreSQL cannot index text that long."""
    first = await save(session, make.variant(release_id, alt="T" + "ACGT" * 2500))
    second = await save(session, make.variant(release_id, alt="T" + "ACGA" * 2500))

    assert first.public_id != second.public_id
    assert len(first.public_id) == len("11-5227002-") + 32


async def test_one_clinvar_id_may_have_a_position_on_x_and_on_y(
    session: AsyncSession, release_id: int
):
    for chromosome in ("X", "Y"):
        await save(session, make.variant(release_id, chromosome=chromosome))

    found = await session.scalar(
        select(func.count()).select_from(Variant).where(Variant.clinvar_id == 15333)
    )
    assert found == 2


async def test_large_rsids_fit(session: AsyncSession, release_id: int):
    variant = await save(session, make.variant(release_id, rsid=2_552_302_648))
    assert variant.rsid == 2_552_302_648


@pytest.mark.parametrize(
    "wrong",
    [
        {"alt": "T"},
        {"alt": "R"},
        {"ref": ""},
        {"ref": "t"},
        {"position": 0},
        {"chromosome": "23"},
        {"chromosome": "chr11"},
        {"kind": "typo"},
    ],
    ids=str,
)
async def test_impossible_variants_are_refused(
    session: AsyncSession, release_id: int, wrong: dict[str, Any]
):
    # Plain SQL, because the Python layer would reject some of these before the database could.
    row = {"chromosome": "11", "position": 1, "ref": "T", "alt": "A", "kind": "single_nucleotide"}
    with pytest.raises(DBAPIError, match=r"check constraint|value too long"):
        await session.execute(
            text(
                "INSERT INTO variant (chromosome, position, ref, alt, kind, release_id)"
                " VALUES (:chromosome, :position, :ref, :alt, :kind, :release_id)"
            ),
            {**row, **wrong, "release_id": release_id},
        )


async def test_gene_symbols_are_unique_whatever_the_case(session: AsyncSession, release_id: int):
    await save(session, make.gene(release_id))
    with pytest.raises(IntegrityError, match="uq_gene_symbol_upper"):
        await save(session, make.gene(release_id, hgnc_id="HGNC:1", symbol="hbb"))


async def test_an_alias_may_be_another_genes_symbol(session: AsyncSession, release_id: int):
    await save(session, make.gene(release_id))
    other = await save(session, make.gene(release_id, hgnc_id="HGNC:1", symbol="OTHER"))
    await save(session, GeneAlias(gene_id=other.id, alias="HBB", kind="previous"))


async def test_misspelled_gene_names_can_be_found(session: AsyncSession, release_id: int):
    gene = await save(session, make.gene(release_id))
    found = await session.scalar(
        text("SELECT id FROM gene WHERE name % 'hemoglobn subunit'"),
    )
    assert found == gene.id


async def test_a_gene_has_only_one_select_transcript(session: AsyncSession, release_id: int):
    gene = await save(session, make.gene(release_id))
    await save(session, make.transcript(release_id, gene.id))
    names = {"refseq_id": "NM_2.1", "ensembl_id": "ENST2.1"}
    await save(session, make.transcript(release_id, gene.id, mane_status="plus_clinical", **names))

    names = {"refseq_id": "NM_3.1", "ensembl_id": "ENST3.1"}
    with pytest.raises(IntegrityError, match="one_select_per_gene"):
        await save(session, make.transcript(release_id, gene.id, **names))


NO_CODING = {"coding_start": None, "coding_end": None}
NO_POSITION = {"chromosome": None, "start_position": None, "end_position": None, "strand": None}


async def test_a_transcript_may_have_no_position(session: AsyncSession, release_id: int):
    """ABO is a real example: its transcript does not match the main chromosome sequence."""
    gene = await save(session, make.gene(release_id, symbol="ABO"))
    await save(session, make.transcript(release_id, gene.id, **NO_CODING, **NO_POSITION))


@pytest.mark.parametrize(
    "wrong",
    [
        {"strand": None},
        {"strand": 0},
        {"start_position": 5227072},
        {"coding_start": 5225463},
        {"coding_end": None},
        NO_POSITION,
    ],
    ids=str,
)
async def test_inconsistent_transcripts_are_refused(
    session: AsyncSession, release_id: int, wrong: dict[str, Any]
):
    gene = await save(session, make.gene(release_id))
    with pytest.raises(IntegrityError, match="check constraint"):
        await save(session, make.transcript(release_id, gene.id, **wrong))


async def test_only_one_release_per_source_is_current(session: AsyncSession, release_id: int):
    await save(session, make.release(version="2027-01-25", status="loading"))
    await save(session, make.release(source="hgnc"))
    with pytest.raises(IntegrityError, match="one_current_per_source"):
        await save(session, make.release(version="2027-02-22"))


async def test_protein_length_is_calculated(session: AsyncSession, release_id: int):
    protein = await save(session, make.protein(release_id))
    assert protein.length == len("MVHLTPEEK")


async def test_a_feature_may_have_an_unknown_end(session: AsyncSession, release_id: int):
    protein = await save(session, make.protein(release_id))
    feature = ProteinFeature(protein_id=protein.id, kind="Chain", start_position=5)
    await save(session, feature)
    await session.refresh(feature)
    assert feature.evidence == []


async def test_structure_confidence_must_be_a_percentage(session: AsyncSession, release_id: int):
    protein = await save(session, make.protein(release_id))
    with pytest.raises(IntegrityError, match="mean_confidence"):
        await save(
            session,
            Structure(
                protein_id=protein.id,
                model_id="AF-P68871-F1",
                model_version=6,
                model_url="x",
                mean_confidence=101,
                start_position=1,
                end_position=9,
                release_id=release_id,
            ),
        )


async def test_conditions_are_not_repeated(session: AsyncSession, release_id: int):
    """Including conditions without a MedGen ID, which plain SQL would treat as all different."""
    await save(session, Condition(name="Sickle cell disease"))
    with pytest.raises(IntegrityError, match="uq_condition_name_medgen_id"):
        await save(session, Condition(name="Sickle cell disease"))


async def test_deleting_a_variant_removes_everything_about_it(
    session: AsyncSession, release_id: int
):
    gene = await save(session, make.gene(release_id))
    transcript = await save(session, make.transcript(release_id, gene.id))
    await save(
        session,
        Exon(transcript_id=transcript.id, number=1, start_position=5226930, end_position=5227071),
    )
    variant = await save(session, make.variant(release_id))
    condition = await save(session, Condition(name="Sickle cell disease"))
    session.add(
        VariantConsequence(
            variant_id=variant.id,
            transcript_id=transcript.id,
            consequence="missense_variant",
            hgvs_p="p.Glu7Val",
            protein_position=7,
        )
    )
    for kind in ("germline", "oncogenicity"):
        await save(
            session,
            ClinvarRecord(
                variant_id=variant.id,
                kind=kind,
                classification="Pathogenic",
                classification_group="pathogenic",
                review_status="criteria provided, single submitter",
                stars=1,
                release_id=release_id,
            ),
        )
    await save(
        session,
        ClinvarRecordCondition(variant_id=variant.id, kind="germline", condition_id=condition.id),
    )

    await session.execute(delete(Variant).where(Variant.id == variant.id))

    for table in (VariantConsequence, ClinvarRecord, ClinvarRecordCondition):
        assert await session.scalar(select(func.count()).select_from(table)) == 0
    assert await session.get(Condition, condition.id)
