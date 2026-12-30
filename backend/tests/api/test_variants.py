"""Variant pages and rsIDs."""

from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.core.errors import SourceUnavailableError
from app.providers.ensembl import Allele
from loader.reference_variants import REFERENCE_VARIANTS, ReferenceVariant

pytestmark = pytest.mark.integration


def variant(api: TestClient, variant_id: str) -> dict[str, Any]:
    response = api.get(f"variants/{variant_id}")
    assert response.status_code == 200, response.text
    return response.json()


@pytest.mark.parametrize(
    "expected",
    [variant for variant in REFERENCE_VARIANTS if variant.gene == "HBB"],
    ids=lambda variant: variant.public_id,
)
def test_reference_variants_are_correct(api: TestClient, expected: ReferenceVariant):
    result = variant(api, expected.public_id)
    [effect] = result["effects"]

    assert result["rsid"] == f"rs{expected.rsid}"
    assert effect["geneSymbol"] == expected.gene
    assert effect["hgvsC"] == expected.hgvs_c
    assert effect["hgvsP"] == expected.hgvs_p
    assert effect["consequence"] == expected.consequence
    assert {answer["kind"]: answer["group"] for answer in result["clinvar"]} == expected.clinvar


def test_the_sickle_cell_story_is_complete(api: TestClient):
    result = variant(api, "11-5227002-T-A")
    [effect] = result["effects"]

    # The gene is read on the other strand, so T to A on the chromosome is A to T in the gene.
    assert (effect["readingRef"], effect["readingAlt"]) == ("A", "T")
    assert effect["place"] == {"region": "exon", "number": 1, "exonCount": 3}
    reading = effect["reading"]
    place = effect["proteinPosition"] - reading["firstCodon"]
    assert reading["before"][place] == {"letters": "GAG", "aminoAcid": "E"}
    assert reading["after"][place] == {"letters": "GTG", "aminoAcid": "V"}
    assert (reading["lengthBefore"], reading["lengthAfter"]) == (147, 147)
    assert effect["substitution"]["before"]["charge"] == "negative"
    assert effect["substitution"]["after"]["charge"] == "neutral"
    assert effect["protein"]["accession"] == "P68871"
    assert effect["protein"]["structure"]["modelId"] == "AF-P68871-F1"
    assert "Globin" in [feature["description"] for feature in effect["protein"]["features"]]
    [answer] = result["clinvar"]
    assert any("Sickle cell" in condition["name"] for condition in answer["conditions"])
    assert "clinvar" in [source["source"] for source in result["sources"]]


def test_an_early_stop_shortens_the_protein(api: TestClient):
    [effect] = variant(api, "11-5226943-C-A")["effects"]

    assert effect["reading"]["after"][-1]["aminoAcid"] == "*"
    assert effect["reading"]["lengthAfter"] == 26
    assert effect["substitution"] is None


def test_a_change_in_an_intron_has_no_protein_story(api: TestClient):
    [effect] = variant(api, "11-5226820-C-T")["effects"]

    assert effect["place"] == {"region": "intron", "number": 1, "exonCount": 3}
    assert effect["reading"] is None
    assert effect["protein"]["features"] == []


def test_a_change_before_the_gene_is_outside(api: TestClient):
    [effect] = variant(api, "11-5227099-T-C")["effects"]

    assert effect["place"]["region"] == "outside"


def test_calculates_a_change_that_clinvar_does_not_have(api: TestClient):
    result = variant(api, "11-5227002-T-C")

    assert result["origin"] == "calculated"
    assert result["clinvar"] == []
    assert result["effects"][0]["hgvsP"] == "p.Glu7Gly"
    assert result["effects"][0]["proteinChangeCheck"] == "not_checked"


def test_letters_that_stay_the_same_are_ignored(api: TestClient):
    assert variant(api, "chr11-5227001-CT-CA")["id"] == "11-5227002-T-A"


@pytest.mark.parametrize(
    ("variant_id", "status", "code"),
    [
        ("sickle", 422, "invalid_variant_id"),
        ("11-5227002-T-T", 422, "invalid_variant_id"),
        ("11-5227002-G-A", 422, "reference_mismatch"),
        # In an intron we can't check the letters, so we don't guess.
        ("11-5226900-T-A", 404, "variant_not_found"),
        ("1-1-A-T", 404, "variant_not_found"),
        ("11-5227002-" + "0" * 32, 404, "variant_not_found"),
    ],
)
def test_refuses_what_it_cannot_confirm(api: TestClient, variant_id: str, status: int, code: str):
    response = api.get(f"variants/{variant_id}")

    assert (response.status_code, response.json()["code"]) == (status, code)


def test_rsid_adds_changes_that_only_ensembl_has(api: TestClient, ensembl: Any):
    ensembl.alleles[334] = [Allele("11", 5227002, "T", alt) for alt in "ACG"]
    result = api.get("rsids/rs334").json()

    assert [(a["id"], a["origin"], a["hgvsP"]) for a in result["alleles"]] == [
        ("11-5227002-T-A", "clinvar", "p.Glu7Val"),
        ("11-5227002-T-G", "clinvar", "p.Glu7Ala"),
        ("11-5227002-T-C", "calculated", "p.Glu7Gly"),
    ]
    assert result["liveLookup"] == "done"


def test_rsid_outside_our_genes_is_marked(api: TestClient, ensembl: Any):
    ensembl.alleles[7412] = [Allele("19", 44908822, "C", "T")]

    [allele] = api.get("rsids/rs7412").json()["alleles"]
    assert (allele["origin"], allele["geneSymbol"]) == ("ensembl", None)


def test_rsid_still_works_when_ensembl_is_down(api: TestClient, ensembl: Any):
    ensembl.error = SourceUnavailableError("Ensembl could not be reached.")
    known, unknown = api.get("rsids/rs334"), api.get("rsids/rs7412")

    assert known.json()["liveLookup"] == "unavailable"
    assert len(known.json()["alleles"]) == 2
    assert unknown.status_code == 502


def test_unknown_and_malformed_rsids(api: TestClient):
    assert api.get("rsids/rs99999999999").json()["code"] == "rsid_not_found"
    assert api.get("rsids/334").status_code == 422
