"""Genes, their variants, proteins, conditions and sources."""

import pytest
from fastapi.testclient import TestClient

pytestmark = pytest.mark.integration


def test_a_gene_with_its_exons_and_protein(api: TestClient):
    gene = api.get("genes/hbb").json()

    assert (gene["symbol"], gene["hgncId"]) == ("HBB", "HGNC:4827")
    [transcript] = gene["transcripts"]
    assert transcript["refseqId"] == "NM_000518.5"
    assert [exon["number"] for exon in transcript["exons"]] == [1, 2, 3]
    assert transcript["exons"][0]["end"] == 5227071  # Exon 1 is read first, on the right.
    assert transcript["proteinLength"] == 147
    assert transcript["protein"]["accession"] == "P68871"


def test_a_gene_without_a_place_on_the_main_chromosomes(api: TestClient):
    [transcript] = api.get("genes/ABO").json()["transcripts"]

    assert transcript["chromosome"] is None
    assert transcript["exons"] == []


@pytest.mark.parametrize("path", ["genes/NOPE", "genes/NOPE/variants", "genes/NOPE/variant-map"])
def test_unknown_genes(api: TestClient, path: str):
    response = api.get(path)

    assert (response.status_code, response.json()["code"]) == (404, "gene_not_found")


def test_pages_cover_every_variant_once_and_in_order(api: TestClient):
    everything = api.get("genes/HBB/variants", params={"limit": 100}).json()["variants"]
    seen, cursor = [], None
    while True:
        parameters = {"limit": 3} | ({"cursor": cursor} if cursor else {})
        page = api.get("genes/HBB/variants", params=parameters).json()
        seen += page["variants"]
        cursor = page["nextCursor"]
        if cursor is None:
            break

    assert seen == everything
    assert len({variant["id"] for variant in seen}) == 10
    positions = [variant["proteinPosition"] for variant in seen]
    known = [position for position in positions if position is not None]
    assert positions == [*sorted(known), *[None] * (10 - len(known))]


@pytest.mark.parametrize(
    ("filters", "ids"),
    [
        ({"from": 7, "to": 7}, {"11-5227002-T-A", "11-5227002-T-G"}),
        ({"consequence": "stop_gained", "from": 27, "to": 27}, {"11-5226943-C-A"}),
        ({"from": 7, "to": 7, "classification": "benign"}, {"11-5227002-T-G"}),
        ({"from": 7, "to": 7, "minStars": 2}, {"11-5227002-T-A"}),
        ({"consequence": ["splice_donor_variant", "upstream_gene_variant"]}, None),
    ],
)
def test_filters(api: TestClient, filters: dict, ids: set[str] | None):
    variants = api.get("genes/HBB/variants", params=filters).json()["variants"]

    expected = ids or {"11-5226929-C-T", "11-5227099-T-C"}
    assert {variant["id"] for variant in variants} == expected


def test_filters_by_condition(api: TestClient):
    parameters = {"condition": "C0002895"}
    variants = api.get("genes/HBB/variants", params=parameters).json()["variants"]

    assert "11-5227002-T-A" in {variant["id"] for variant in variants}
    unknown = api.get("genes/HBB/variants", params={"condition": "nothing"})
    assert unknown.json()["code"] == "condition_not_found"


@pytest.mark.parametrize("cursor", ["xx", "%%%", "OTk5OTk5OTk5OTk5OjE"])
def test_a_damaged_page_link_is_refused(api: TestClient, cursor: str):
    assert api.get("genes/HBB/variants", params={"cursor": cursor}).status_code == 422


def test_the_variant_map_counts_everything(api: TestClient):
    answer = api.get("genes/HBB/variant-map").json()

    assert answer["total"] == 10
    assert answer["proteinLength"] == 147
    assert sum(answer["byConsequence"].values()) == 10
    assert sum(answer["byClassification"].values()) == 10
    pathogenic = answer["classifications"].index("pathogenic")
    missense = answer["consequences"].index("missense_variant")
    assert [7, missense, pathogenic, 2, 1] in answer["points"]


def test_a_protein(api: TestClient):
    protein = api.get("proteins/p68871").json()

    assert protein["entryName"] == "HBB_HUMAN"
    assert protein["length"] == sum(protein["properties"]["composition"].values()) == 147
    assert protein["properties"]["isoelectricPoint"] == pytest.approx(6.74, abs=0.01)
    assert [gene["symbol"] for gene in protein["genes"]] == ["HBB"]
    assert protein["structure"]["meanConfidence"] > 90
    assert api.get("proteins/P00000").json()["code"] == "protein_not_found"


def test_a_condition_and_its_genes(api: TestClient):
    condition = api.get("conditions/C0002895").json()

    assert condition["condition"]["name"] == "Sickle cell-hemoglobin SS disease"
    assert [gene["symbol"] for gene in condition["genes"]] == ["HBB"]
    assert condition["geneCount"] == 1
    assert api.get("conditions/nothing").json()["code"] == "condition_not_found"


def test_sources_have_a_version_and_a_credit(api: TestClient):
    answer = api.get("sources").json()

    assert [source["source"] for source in answer["sources"]] == [
        *("hgnc", "mane", "uniprot", "alphafold", "clinvar")
    ]
    assert all(source["version"] and source["credit"] for source in answer["sources"])
    assert answer["sources"][-1]["skipped"] == {"no exact letters": 2}
    assert answer["liveSources"][0]["name"] == "Ensembl"


def test_browsers_only_download_again_after_a_new_load(api: TestClient):
    first = api.get("genes/HBB")
    again = api.get("genes/HBB", headers={"If-None-Match": first.headers["etag"]})
    other = api.get("genes/HBB", headers={"If-None-Match": '"older"'})
    drawing = api.get("genes/HBB/variant-map")

    assert again.status_code == 304
    assert again.content == b""
    assert other.status_code == 200
    assert drawing.headers["etag"] == first.headers["etag"]
    assert "etag" not in api.get("genes/NOPE").headers
