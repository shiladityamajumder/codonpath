"""The lists behind the sitemap: every key must lead to a page."""

import pytest
from fastapi.testclient import TestClient

from app.modules.sitemap import repository

pytestmark = pytest.mark.integration


def test_lists_genes_with_variants(api: TestClient):
    # HBD and ABO are in the test data too, but have no variants.
    assert api.get("sitemap/genes").json()["keys"] == ["HBB"]


def test_lists_only_conditions_with_enough_reports(
    api: TestClient, monkeypatch: pytest.MonkeyPatch
):
    assert api.get("sitemap/conditions").json()["keys"] == []

    monkeypatch.setattr(repository, "_FEWEST_PATHOGENIC", 1)
    keys = api.get("sitemap/conditions").json()["keys"]

    assert "C0002895" in keys
    assert len(keys) == len(set(keys))
    assert all(api.get(f"conditions/{key}").status_code == 200 for key in keys)


def test_lists_only_well_reviewed_variants(api: TestClient, monkeypatch: pytest.MonkeyPatch):
    strict = api.get("sitemap/variants").json()["keys"]
    monkeypatch.setattr(repository, "_FEWEST_STARS", 2)
    keys = api.get("sitemap/variants").json()["keys"]

    assert set(strict) < set(keys)
    assert "11-5227002-T-A" in keys
    for key in keys:
        assert api.get(f"variants/{key}").json()["clinvar"][0]["stars"] >= 2


def test_unknown_lists(api: TestClient):
    assert api.get("sitemap/proteins").status_code == 422
