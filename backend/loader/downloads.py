"""Downloads source files, checks them and keeps them for the next run."""

import hashlib
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import date
from email.utils import parsedate_to_datetime
from pathlib import Path
from typing import BinaryIO

import httpx2 as httpx

DATA_FOLDER = Path(__file__).resolve().parents[2] / "data"

_PARALLEL_PARTS = 4
_PARTS_FROM_BYTES = 50_000_000
_ATTEMPTS = 5
_CHUNK_BYTES = 1 << 20


class DownloadError(Exception):
    """A file could not be downloaded completely, or its checksum is wrong."""


@dataclass(frozen=True, slots=True)
class SourceFile:
    path: Path
    url: str
    checksum: str
    # The day the source last changed the file.
    released_on: date


def md5_of(path: Path) -> str:
    # MD5 is what the sources publish. It guards against broken downloads, not attackers.
    digest = hashlib.md5(usedforsecurity=False)
    with path.open("rb") as file:
        while chunk := file.read(_CHUNK_BYTES):
            digest.update(chunk)
    return digest.hexdigest()


def new_client() -> httpx.Client:
    return httpx.Client(follow_redirects=True, timeout=httpx.Timeout(30, read=120))


def fetch(client: httpx.Client, url: str, folder: Path, checksum: str) -> SourceFile:
    """Return a verified copy of the file, downloading it only when we don't have it yet."""
    head = client.head(url)
    head.raise_for_status()
    path = folder / url.rsplit("/", 1)[-1]
    if not path.exists() or md5_of(path) != checksum:
        folder.mkdir(parents=True, exist_ok=True)
        partial = path.with_name(path.name + ".part")
        _download(client, url, partial, int(head.headers["Content-Length"]))
        if md5_of(partial) != checksum:
            partial.unlink()
            raise DownloadError(f"{url} arrived damaged: its checksum is wrong.")
        partial.replace(path)
    released_on = parsedate_to_datetime(head.headers["Last-Modified"]).date()
    return SourceFile(path, url, checksum, released_on)


def _download(client: httpx.Client, url: str, path: Path, size: int) -> None:
    """NCBI limits the speed of each connection, so large files are fetched in parts."""
    count = _PARALLEL_PARTS if size >= _PARTS_FROM_BYTES else 1
    edges = [size * part // count for part in range(count + 1)]
    with path.open("wb") as file:
        file.truncate(size)

    def get_part(part: int) -> None:
        with path.open("r+b") as file:
            _download_range(client, url, file, edges[part], edges[part + 1])

    with ThreadPoolExecutor(count) as pool:
        list(pool.map(get_part, range(count)))


def _download_range(client: httpx.Client, url: str, file: BinaryIO, start: int, end: int) -> None:
    file.seek(start)

    def continue_download() -> None:
        # After a dropped connection we continue from the last letter that arrived.
        headers = {"Range": f"bytes={file.tell()}-{end - 1}"}
        with client.stream("GET", url, headers=headers) as response:
            if response.status_code != httpx.codes.PARTIAL_CONTENT:
                response.raise_for_status()
                raise DownloadError(f"{url} does not support downloading in parts.")
            for chunk in response.iter_raw(_CHUNK_BYTES):
                file.write(chunk)
        if file.tell() != end:
            raise httpx.ReadError("The connection closed early.")

    with_retries(continue_download)


def with_retries[Result](action: Callable[[], Result]) -> Result:
    """Try again after a network problem, waiting a little longer each time."""
    for attempt in range(1, _ATTEMPTS):
        try:
            return action()
        except httpx.TransportError:
            time.sleep(2**attempt)
    return action()
