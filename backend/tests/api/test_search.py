from fastapi.testclient import TestClient


def test_search_returns_camel_case_result(client: TestClient):
    response = client.get("/api/v1/search", params={"q": "HBB E7V"})

    assert response.status_code == 200
    assert response.json() == {
        "query": "HBB E7V",
        "interpretations": [{"kind": "protein_change", "identifier": "HBB p.Glu7Val"}],
    }


def test_unrecognised_text_returns_a_helpful_problem(client: TestClient):
    response = client.get("/api/v1/search", params={"q": "??"})

    assert response.status_code == 422
    assert response.headers["content-type"] == "application/problem+json"
    problem = response.json()
    assert problem["code"] == "unrecognised_search"
    assert "HBB" in problem["detail"]
    assert problem["requestId"] == response.headers["x-request-id"]


def test_missing_and_oversized_text_are_rejected(client: TestClient):
    assert client.get("/api/v1/search").json()["code"] == "invalid_input"
    assert client.get("/api/v1/search", params={"q": "A" * 65}).status_code == 422
