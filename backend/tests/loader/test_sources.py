"""Every source, loaded from real excerpts into a real database."""

import importlib
from collections.abc import Sequence
from typing import Any

import pytest

from loader import reference_variants
from loader.database import Connection
from loader.releases import CheckFailedError, current_version
from tests.loader.conftest import Loaders

pytestmark = pytest.mark.integration

# The reference variants that are in the test files.
HBB_VARIANTS = tuple(v for v in reference_variants.REFERENCE_VARIANTS if v.gene == "HBB")


@pytest.fixture(autouse=True)
def only_hbb(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(reference_variants, "REFERENCE_VARIANTS", HBB_VARIANTS)


def rows(connection: Connection, query: Any, parameters: Sequence[Any] = ()) -> list[Any]:
    return connection.execute(query, parameters or None).fetchall()


def everything(connection: Connection) -> list[Any]:
    """The content of all tables, without the numbers PostgreSQL hands out."""
    return [
        rows(connection, query)
        for query in (
            "SELECT id, hgnc_id, symbol, ensembl_id FROM gene ORDER BY hgnc_id",
            "SELECT gene_id, alias, kind FROM gene_alias ORDER BY 1, 2",
            "SELECT id, refseq_id, start_position, coding_sequence FROM transcript ORDER BY 2",
            "SELECT * FROM exon ORDER BY 1, 2",
            "SELECT id, accession, sequence FROM protein ORDER BY 2",
            "SELECT * FROM protein_link ORDER BY 1, 2",
            "SELECT public_id, rsid, clinvar_id, kind FROM variant ORDER BY 1",
            "SELECT * FROM variant_consequence ORDER BY 1, 2",
            "SELECT variant_id, kind, classification, stars FROM clinvar_record ORDER BY 1, 2",
            "SELECT variant_id, clinvar_record_condition.kind, name, medgen_id, mondo_id"
            " FROM clinvar_record_condition JOIN condition ON condition.id = condition_id"
            " ORDER BY 1, 2, 3",
        )
    ]


def test_loads_everything_and_a_repeat_changes_nothing(loaders: Loaders) -> None:
    connection = loaders.connection
    for load in (loaders.hgnc, loaders.mane, loaders.uniprot, loaders.alphafold, loaders.clinvar):
        load()
    first = everything(connection)
    for load in (loaders.hgnc, loaders.mane, loaders.uniprot, loaders.alphafold, loaders.clinvar):
        load()

    assert everything(connection) == first
    assert reference_variants.check(connection) == []
    assert rows(connection, "SELECT count(*), count(DISTINCT source) FROM data_release") == [(5, 5)]


def test_genes(loaders: Loaders) -> None:
    assert loaders.hgnc().loaded == 3

    assert rows(
        loaders.connection,
        "SELECT hgnc_id, name, cytogenetic_location, ensembl_id, ncbi_id FROM gene"
        " WHERE symbol = 'HBB'",
    ) == [("HGNC:4827", "hemoglobin subunit beta", "11p15.4", "ENSG00000244734", 3043)]
    assert ("beta-globin", "alternative") in rows(
        loaders.connection, "SELECT alias, kind FROM gene_alias"
    )


def test_two_genes_can_swap_symbols(loaders: Loaders) -> None:
    loaders.hgnc()
    loaders.connection.execute(
        "UPDATE gene SET symbol = CASE symbol WHEN 'HBB' THEN 'temporary' ELSE symbol END"
    )
    loaders.connection.execute("UPDATE gene SET symbol = 'HBB' WHERE symbol = 'HBD'")
    loaders.connection.execute("UPDATE gene SET symbol = 'HBD' WHERE symbol = 'temporary'")

    loaders.hgnc("2")

    assert rows(
        loaders.connection,
        "SELECT hgnc_id FROM gene WHERE symbol IN ('HBB', 'HBD') ORDER BY symbol",
    ) == [("HGNC:4827",), ("HGNC:4829",)]


def test_transcripts(loaders: Loaders) -> None:
    loaders.hgnc()
    report = loaders.mane()

    assert report.checks["proteins_that_differ_from_the_published_sequence"] == []
    [hbb] = rows(
        loaders.connection,
        "SELECT chromosome, start_position, end_position, strand, coding_start, coding_end,"
        " left(coding_sequence, 9) FROM transcript WHERE refseq_id = 'NM_000518.5'",
    )
    assert hbb == ("11", 5225464, 5227071, -1, 5225598, 5227021, "ATGGTGCAT")
    # Exon 1 is the first one read, which is the highest position on this strand.
    assert rows(
        loaders.connection,
        "SELECT exon.start_position FROM exon JOIN transcript ON transcript.id = transcript_id"
        " WHERE refseq_id = 'NM_000518.5' ORDER BY number",
    ) == [(5226930,), (5226577,), (5225464,)]


def test_abo_has_a_protein_but_no_position(loaders: Loaders) -> None:
    loaders.hgnc()
    loaders.mane()

    assert rows(
        loaders.connection,
        "SELECT chromosome, coding_sequence IS NOT NULL FROM transcript"
        " JOIN gene ON gene.id = gene_id WHERE symbol = 'ABO'",
    ) == [(None, True)]


def test_proteins_and_structures(loaders: Loaders) -> None:
    for load in (loaders.hgnc, loaders.mane, loaders.uniprot, loaders.alphafold):
        load()

    [(name, length, function, identical, model, confidence)] = rows(
        loaders.connection,
        "SELECT protein.name, length, function_text, sequence_identical, model_id,"
        " mean_confidence::float FROM protein JOIN protein_link ON protein_id = protein.id"
        " JOIN structure ON structure.protein_id = protein.id WHERE accession = 'P68871'",
    )
    assert (name, length, identical) == ("Hemoglobin subunit beta", 147, True)
    assert function.startswith("Involved in oxygen transport")
    assert "Functions as an endogenous inhibitor" not in function  # About a fragment, spinorphin.
    assert (model, confidence) == ("AF-P68871-F1", 97.19)
    assert ("Binding site", 64, 64, "distal binding residue") in rows(
        loaders.connection,
        "SELECT kind, start_position, end_position, description FROM protein_feature",
    )


def test_clinvar_accounts_for_every_row(loaders: Loaders) -> None:
    for load in (loaders.hgnc, loaders.mane):
        load()
    report = loaders.clinvar()

    assert report.loaded == 10
    assert report.skipped["no exact letters"] == 2
    assert report.checks["every_row_accounted_for"]["in_file"] == 12
    # Seven have a protein change. One is named on NM_000518.4, an older version than ours, and
    # those are counted apart.
    assert report.checks["protein_change_recalculated"] == {"same": 6, "different": 0}
    assert report.checks["older_transcript_version"] == 1
    [sickle] = rows(
        loaders.connection,
        "SELECT rsid, classification, stars, array_agg(name ORDER BY name) FROM variant"
        " JOIN clinvar_record USING (release_id) JOIN clinvar_record_condition"
        " ON clinvar_record_condition.variant_id = clinvar_record.variant_id"
        " JOIN condition ON condition.id = condition_id"
        " WHERE clinvar_record.variant_id = variant.id AND public_id = '11-5227002-T-A'"
        " GROUP BY 1, 2, 3",
    )
    assert sickle[:3] == (334, "Pathogenic", 2)
    assert any("sickle cell" in name.lower() for name in sickle[3])


def test_counts_the_genes_of_each_condition(loaders: Loaders) -> None:
    for load in (loaders.hgnc, loaders.mane, loaders.clinvar):
        load()

    [(symbol, variants, pathogenic)] = rows(
        loaders.connection,
        "SELECT symbol, variant_count, pathogenic_count FROM condition_gene"
        " JOIN gene ON gene.id = gene_id JOIN condition ON condition.id = condition_id"
        " WHERE condition.name = 'Sickle cell-hemoglobin SS disease'",
    )
    assert symbol == "HBB"
    assert 1 <= pathogenic <= variants


def test_counts_the_variants_of_each_gene(loaders: Loaders) -> None:
    for load in (loaders.hgnc, loaders.mane, loaders.clinvar):
        load()

    counts = rows(
        loaders.connection,
        "SELECT symbol, variant_count, pathogenic_count FROM gene_variant_count"
        " JOIN gene ON gene.id = gene_id",
    )
    [pathogenic] = rows(
        loaders.connection,
        "SELECT count(*) FROM clinvar_record"
        " WHERE kind = 'germline' AND classification_group = 'pathogenic'",
    )
    assert counts == [("HBB", 10, *pathogenic)]


def test_a_failed_check_keeps_the_old_data(
    loaders: Loaders, monkeypatch: pytest.MonkeyPatch
) -> None:
    for load in (loaders.hgnc, loaders.mane, loaders.clinvar):
        load()
    before = everything(loaders.connection)
    # The package offers a function with the same name as this module.
    module = importlib.import_module("loader.sources.clinvar.load")
    monkeypatch.setattr(module, "_LOWEST_AGREEMENT", 1.1)

    with pytest.raises(CheckFailedError):
        loaders.clinvar("2")

    assert everything(loaders.connection) == before
    assert current_version(loaders.connection, "clinvar") == "1"


def test_a_suspiciously_small_release_is_refused(loaders: Loaders) -> None:
    loaders.hgnc()
    loaders.connection.execute("UPDATE data_release SET row_count = 40000")

    with pytest.raises(CheckFailedError, match="enough_rows"):
        loaders.hgnc("2")

    assert current_version(loaders.connection, "hgnc") == "1"
    assert rows(loaders.connection, "SELECT DISTINCT release_id FROM gene") == [(1,)]
