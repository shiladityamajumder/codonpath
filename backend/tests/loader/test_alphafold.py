"""Structure lookups: which model we pick, and continuing an interrupted run."""

from pathlib import Path

import httpx2 as httpx
import pytest

from loader import downloads
from loader.sources.alphafold import look_up_models


def model(entity: str) -> dict[str, object]:
    return {"modelEntityId": entity, "latestVersion": 6, "sequence": "MV"}


def test_picks_the_main_model_and_remembers_the_answers(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(downloads.time, "sleep", lambda _: None)
    asked: list[str] = []

    def alphafold(request: httpx.Request) -> httpx.Response:
        accession = request.url.path.rsplit("/", 1)[-1]
        asked.append(accession)
        if accession == "P04637":
            return httpx.Response(200, json=[model("AF-P04637-2-F1"), model("AF-P04637-F1")])
        if accession == "P38398" and asked.count(accession) == 1:
            return httpx.Response(503)
        return httpx.Response(404)

    client = httpx.Client(transport=httpx.MockTransport(alphafold))
    cache = tmp_path / "alphafold" / "models.jsonl"
    found = dict(look_up_models(client, ["P04637", "P38398"], cache))

    assert found["P04637"] is not None
    assert found["P04637"]["modelEntityId"] == "AF-P04637-F1"
    assert found["P38398"] is None

    # A stopped run can leave half a line behind. Only that protein is asked for again.
    asked.clear()
    cache.write_text(cache.read_text() + '{"accession": "Q8WZ42", "mo')
    again = dict(look_up_models(client, ["P04637", "P38398", "Q8WZ42"], cache))

    assert asked == ["Q8WZ42"]
    assert again["P04637"] == found["P04637"]
    assert dict(look_up_models(client, ["P04637", "Q8WZ42"], cache))["Q8WZ42"] is None
    assert asked == ["Q8WZ42"]
