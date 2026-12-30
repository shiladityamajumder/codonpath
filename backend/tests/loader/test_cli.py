"""The commands, with the internet replaced by test files."""

from collections.abc import Callable
from typing import Any

import pytest
from typer.testing import CliRunner

from loader import cli, database
from loader.database import Connection, connection_url
from loader.downloads import SourceFile
from loader.releases import Candidate
from loader.sources import hgnc

pytestmark = pytest.mark.integration


@pytest.fixture
def run(
    connection: Connection,
    source_file: Callable[[str], SourceFile],
    monkeypatch: pytest.MonkeyPatch,
) -> Callable[..., Any]:
    file = source_file("hgnc.txt")
    candidate = Candidate("hgnc", "2026-12-18", file.url, file.checksum, file.released_on)
    monkeypatch.setattr(hgnc, "find", lambda client, folder: (candidate, [file]))
    url = connection_url(connection)
    connect = database.connect
    monkeypatch.setattr(database, "connect", lambda: connect(url))
    return lambda *words: CliRunner().invoke(cli.app, words)


def test_loads_then_skips_then_loads_again_when_forced(run: Callable[..., Any]) -> None:
    assert "hgnc: 3 loaded" in run("run", "hgnc").output
    assert "hgnc: 2026-12-18 is already loaded" in run("run", "hgnc").output
    assert "hgnc: 3 loaded" in run("run", "hgnc", "--force").output
    assert "current" in run("status").output


def test_explains_what_must_be_loaded_first(run: Callable[..., Any]) -> None:
    result = run("run", "mane")

    assert result.exit_code == 1
    assert "Load hgnc first" in result.output


def test_refuses_an_unknown_source(run: Callable[..., Any]) -> None:
    assert run("run", "wikipedia").exit_code == 2


def test_check_reports_wrong_data(run: Callable[..., Any]) -> None:
    result = run("check")

    assert result.exit_code == 1
    assert "11-5227002-T-A" in result.output


def test_only_one_load_at_a_time(run: Callable[..., Any], connection: Connection) -> None:
    database.take_lock(connection)
    try:
        assert "already running" in run("run", "hgnc").output
    finally:
        connection.execute("SELECT pg_advisory_unlock_all()")


def test_a_failed_load_is_recorded(
    run: Callable[..., Any], connection: Connection, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fail(*_: Any) -> None:
        raise RuntimeError("the disk is full")

    monkeypatch.setattr(hgnc, "load", fail)
    result = run("run", "hgnc")

    assert isinstance(result.exception, RuntimeError)
    assert connection.execute("SELECT status, report FROM data_release").fetchall() == [
        ("failed", {"failed": "the disk is full"})
    ]
