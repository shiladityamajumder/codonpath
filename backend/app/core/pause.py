"""Stops calling something that is down, so that visitors don't wait for it again and again."""

import time


class Pause:
    """After `limit` failures in a row, `active` is true for `seconds`. Then we try again."""

    def __init__(self, limit: int, seconds: float) -> None:
        self._limit = limit
        self._seconds = seconds
        self._failures = 0
        self._until = 0.0

    @property
    def active(self) -> bool:
        return time.monotonic() < self._until

    def record_success(self) -> None:
        self._failures = 0

    def record_failure(self) -> None:
        self._failures += 1
        if self._failures >= self._limit:
            self._failures = 0
            self._until = time.monotonic() + self._seconds
