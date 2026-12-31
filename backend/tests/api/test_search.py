"""What people type into the search box, and what they get."""

import pytest
from fastapi.testclient import TestClient

pytestmark = pytest.mark.integration


def search(api: TestClient, text: str) -> dict:
    response = api.get("search", params={"q": text})
    assert response.status_code == 200, response.text
    return response.json()


def found(result: dict) -> list[tuple[str, str]]:
    return [(item["kind"], item["identifier"]) for item in result["suggestions"]]


@pytest.mark.parametrize(
    ("text", "exact"),
    [
        ("hbb", ("gene", "HBB")),
        ("ENSG00000244734", ("gene", "HBB")),
        ("P68871", ("protein", "P68871")),
        ("RS334", ("rsid", "rs334")),
        ("chr11-5227002-t-a", ("variant", "11-5227002-T-A")),
        ("HBB:p.Glu7Val", ("protein_change", "HBB p.Glu7Val")),
    ],
)
def test_finds_exact_identifiers(api: TestClient, text: str, exact: tuple[str, str]):
    result = search(api, text)

    [interpretation] = result["interpretations"]
    assert (interpretation["kind"], interpretation["identifier"]) == exact
    assert result["suggestions"]
    assert result["message"] is None


def test_an_rsid_suggests_each_of_its_changes(api: TestClient):
    assert found(search(api, "rs334")) == [
        ("variant", "11-5227002-T-A"),
        ("variant", "11-5227002-T-G"),
    ]


def test_an_rsid_we_do_not_have_can_still_be_opened(api: TestClient):
    [suggestion] = search(api, "rs7412")["suggestions"]

    assert (suggestion["kind"], suggestion["identifier"]) == ("rsid", "rs7412")
    assert "Ensembl" in suggestion["note"]


def test_understands_older_numbering(api: TestClient):
    result = search(api, "HBB E6V")

    assert result["interpretations"][0]["identifier"] == "HBB p.Glu7Val"
    assert result["suggestions"][0]["identifier"] == "11-5227002-T-A"
    assert result["suggestions"][0]["note"] == "In older numbering, E6V means p.Glu7Val."


@pytest.mark.parametrize("text", ["HBB E27X", "HBB Glu27Stop", "HBB p.(Glu27Ter)", "E27X HBB"])
def test_finds_an_early_stop_however_it_is_written(api: TestClient, text: str):
    result = search(api, text)

    assert result["interpretations"][0]["identifier"] == "HBB p.Glu27Ter"
    assert found(result)[0] == ("variant", "11-5226943-C-A")
    assert result["message"] is None


def test_says_what_the_older_sign_x_means(api: TestClient):
    assert search(api, "HBB E27X")["suggestions"][0]["note"] == "X is an older sign for a stop."
    older = search(api, "HBB E26X")["suggestions"][0]["note"]
    assert older == "In older numbering, E26X means p.Glu27Ter."


def test_the_same_amino_acid_twice_means_no_change(api: TestClient):
    assert found(search(api, "HBB G57G"))[0] == ("variant", "11-5226721-G-A")


@pytest.mark.parametrize(
    ("text", "message"),
    [
        ("HBB X7V", "Position 7 of HBB is glutamate (Glu), not the stop."),
        ("HBB E150X", "The protein of HBB has only 147 amino acids."),
        ("HBB E7_A9del", "Position 9 of HBB is lysine (Lys), not alanine (Ala)."),
        ("HBB X148Q", "ClinVar has no variant HBB p.Ter148Gln."),
        (
            "G542X",
            "Many genes can have G542X. Write the name of the gene first, as in “HBB E7V”.",
        ),
        ("HBB A7V", "Position 7 of HBB is glutamate (Glu), not alanine (Ala)."),
        ("HBB E999V", "The protein of HBB has only 147 amino acids."),
        ("HBB E7W", "ClinVar has no variant HBB p.Glu7Trp."),
        ("11-5227002-G-C", "The letters G are not at this place in HBB (GRCh38)."),
        ("qqqqqq", "We found no gene, variant, protein or condition for “qqqqqq”."),
    ],
)
def test_explains_why_nothing_was_found(api: TestClient, text: str, message: str):
    result = search(api, text)

    assert result["suggestions"] == []
    assert result["interpretations"] == []
    assert result["message"] == message


def test_a_change_that_clinvar_does_not_have_is_labelled(api: TestClient):
    [suggestion] = search(api, "11-5227002-T-C")["suggestions"]

    assert suggestion["title"] == "HBB p.Glu7Gly"
    assert "Not in ClinVar" in suggestion["note"]


def test_finds_a_disease_by_part_of_its_name(api: TestClient):
    suggestion = search(api, "sickle cell")["suggestions"][0]

    assert suggestion["kind"] == "condition"
    assert suggestion["title"].startswith("Sickle cell")
    assert suggestion["context"] == "Variants reported in HBB"


@pytest.mark.parametrize(("text", "first"), [("BHB", "HBB"), ("sikle cell", "Sickle cell")])
def test_misspelled_text_gives_similar_names(api: TestClient, text: str, first: str):
    result = search(api, text)

    assert result["suggestions"][0]["title"].startswith(first)
    assert result["message"] == f"Nothing is called “{text}”. These names are similar."


def test_finds_genes_by_other_names_and_by_beginning(api: TestClient):
    assert "beta-globin" in search(api, "beta-globin")["suggestions"][0]["note"]
    assert {("gene", "HBB"), ("gene", "HBD")} <= set(found(search(api, "HB")))


def test_wildcards_are_ordinary_text(api: TestClient):
    assert found(search(api, "h%b_")) == []


def test_text_without_letters_is_refused(api: TestClient):
    response = api.get("search", params={"q": "??"})

    assert response.status_code == 422
    assert response.headers["content-type"] == "application/problem+json"
    problem = response.json()
    assert problem["code"] == "unrecognised_search"
    assert problem["requestId"] == response.headers["x-request-id"]


def test_missing_and_oversized_text_are_refused(api: TestClient):
    assert api.get("search").json()["code"] == "invalid_input"
    assert api.get("search", params={"q": "A" * 65}).status_code == 422
