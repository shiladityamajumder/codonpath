"""The Explore page, and the lists of all conditions and genes."""

import pytest
from fastapi.testclient import TestClient

from app.modules.explore.topics import TOPICS

pytestmark = pytest.mark.integration


def test_topics_only_name_conditions_that_exist(api: TestClient):
    topics = api.get("explore").json()["topics"]

    assert topics[0]["title"] == "Blood"
    assert topics[0]["conditions"][0] == {
        "key": "C0002895",
        "name": "Sickle cell disease",
        "summary": "Red blood cells can bend into a sickle shape.",
        "gene": "HBB",
    }
    # The test data has only a few conditions, and links to the others would be broken.
    for topic in topics:
        for condition in topic["conditions"]:
            assert api.get(f"conditions/{condition['key']}").status_code == 200


def test_no_condition_is_in_two_topics():
    ids = [choice.medgen_id for _, choices in TOPICS for choice in choices]

    assert len(ids) == len(set(ids))


def test_chromosomes_and_their_genes(api: TestClient):
    answer = api.get("explore").json()
    chromosomes = {item["name"]: item for item in answer["chromosomes"]}

    assert list(chromosomes) == [*(str(number) for number in range(1, 23)), "X", "Y"]
    eleven = chromosomes["11"]
    # HBB begins at 5.2 million, which is in the second part.
    assert answer["partLength"] == 5_000_000
    assert len(eleven["genesPerPart"]) == 28
    assert eleven["genesPerPart"][:3] == [0, 1, 0]
    assert eleven["geneCount"] == 1
    assert [gene["symbol"] for gene in eleven["topGenes"]] == ["HBB"]
    assert chromosomes["1"]["geneCount"] == 0


def test_the_genes_of_a_chromosome(api: TestClient):
    page = api.get("genes", params={"chromosome": "11"}).json()

    [gene] = page["genes"]
    assert (gene["symbol"], gene["start"], gene["variantCount"]) == ("HBB", 5225464, 10)
    assert 0 < gene["pathogenicCount"] < 10
    assert (page["total"], page["page"], page["pageCount"]) == (1, 1, 1)


def test_conditions_by_first_letter(api: TestClient):
    page = api.get("conditions", params={"letter": "S"}).json()
    names = [condition["name"] for condition in page["conditions"]]

    assert names == sorted(names, key=str.lower)
    assert all(name.upper().startswith("S") for name in names)
    sickle = next(item for item in page["conditions"] if item["key"] == "C0002895")
    assert (sickle["geneCount"], sickle["genes"]) == (1, ["HBB"])


def test_every_condition_is_under_exactly_one_letter(api: TestClient):
    letters = [*(chr(code) for code in range(ord("A"), ord("Z") + 1)), "other"]
    totals = [
        api.get("conditions", params={"letter": letter}).json()["total"] for letter in letters
    ]

    assert sum(totals) == api.get("explore").json()["conditionCount"]


@pytest.mark.parametrize(
    ("path", "status"),
    [
        ("conditions?letter=S&page=2", 404),
        ("genes?chromosome=11&page=2", 404),
        ("conditions?letter=a", 422),
        ("genes?chromosome=23", 422),
        ("genes?chromosome=MT", 422),
        ("genes", 422),
        ("genes?chromosome=11&page=0", 422),
    ],
)
def test_wrong_pages(api: TestClient, path: str, status: int):
    assert api.get(path).status_code == status
