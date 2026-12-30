"""Downloads: parts, broken connections, checksums and reuse."""

import hashlib
import re
from collections.abc import Callable
from datetime import date
from pathlib import Path

import httpx2 as httpx
import pytest

from loader import downloads
from loader.downloads import DownloadError, fetch

CONTENT = bytes(range(256)) * 40
CHECKSUM = hashlib.md5(CONTENT, usedforsecurity=False).hexdigest()
URL = "https://example.org/files/data.gz"


class FileServer:
    """Serves one file in parts, and breaks the first connections if asked to."""

    def __init__(self, broken_answers: int = 0) -> None:
        self.ranges: list[str] = []
        self._broken_answers = broken_answers

    def __call__(self, request: httpx.Request) -> httpx.Response:
        headers = {
            "Content-Length": str(len(CONTENT)),
            "Last-Modified": "Mon, 28 Dec 2026 23:55:59 GMT",
        }
        if request.method == "HEAD":
            return httpx.Response(200, headers=headers)
        self.ranges.append(request.headers["Range"])
        start, end = map(int, re.findall(r"\d+", request.headers["Range"]))
        part = CONTENT[start : end + 1]
        if self._broken_answers:
            self._broken_answers -= 1
            part = part[: len(part) // 2]
        return httpx.Response(206, stream=httpx.ByteStream(part))


@pytest.fixture(autouse=True)
def no_waiting(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(downloads.time, "sleep", lambda _: None)


def client(handler: Callable[[httpx.Request], httpx.Response]) -> httpx.Client:
    return httpx.Client(transport=httpx.MockTransport(handler))


def test_downloads_once_and_reuses_the_copy(tmp_path: Path) -> None:
    server = FileServer()
    first = fetch(client(server), URL, tmp_path, CHECKSUM)
    second = fetch(client(server), URL, tmp_path, CHECKSUM)

    assert first == second
    assert first.path.read_bytes() == CONTENT
    assert first.released_on == date(2026, 12, 28)
    assert len(server.ranges) == 1


def test_large_files_are_fetched_in_parts(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(downloads, "_PARTS_FROM_BYTES", 1000)
    server = FileServer()

    assert fetch(client(server), URL, tmp_path, CHECKSUM).path.read_bytes() == CONTENT
    assert len(server.ranges) == 4


def test_continues_after_a_broken_connection(tmp_path: Path) -> None:
    server = FileServer(broken_answers=2)

    assert fetch(client(server), URL, tmp_path, CHECKSUM).path.read_bytes() == CONTENT
    assert server.ranges == ["bytes=0-10239", "bytes=5120-10239", "bytes=7680-10239"]


def test_a_damaged_file_is_refused_and_removed(tmp_path: Path) -> None:
    with pytest.raises(DownloadError, match="checksum"):
        fetch(client(FileServer()), URL, tmp_path, "0" * 32)

    assert list(tmp_path.iterdir()) == []
