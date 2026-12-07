import os
import threading
import time
from collections import deque

from dotenv import load_dotenv
from fastapi import HTTPException, Request

load_dotenv()

REVIEWS_PER_HOUR = int(os.getenv("REVIEWS_PER_HOUR", "3"))
DAILY_REVIEW_BUDGET = int(os.getenv("DAILY_REVIEW_BUDGET", "30"))
WINDOW_SECONDS = 3600
MAX_TRACKED_CLIENTS = 10_000


class SlidingWindowLimiter:
    def __init__(self, limit: int, window: int):
        self._limit = limit
        self._window = window
        self._hits: dict[str, deque] = {}
        self._lock = threading.Lock()

    def check(self, key: str) -> int:
        """Returns 0 if the request is allowed, else the seconds to wait."""
        now = time.time()
        with self._lock:
            hits = self._hits.setdefault(key, deque())
            while hits and now - hits[0] >= self._window:
                hits.popleft()
            if len(hits) >= self._limit:
                return int(self._window - (now - hits[0])) + 1
            hits.append(now)
            if len(self._hits) > MAX_TRACKED_CLIENTS:
                self._purge(now)
            return 0

    def _purge(self, now: float) -> None:
        stale = [k for k, h in self._hits.items() if not h or now - h[-1] >= self._window]
        for k in stale:
            del self._hits[k]


class DailyBudget:
    def __init__(self, limit: int):
        self._limit = limit
        self._day = self._today()
        self._used = 0
        self._lock = threading.Lock()

    @staticmethod
    def _today() -> str:
        return time.strftime("%Y-%m-%d", time.gmtime())

    def _roll(self) -> None:
        today = self._today()
        if today != self._day:
            self._day, self._used = today, 0

    def exhausted(self) -> bool:
        with self._lock:
            self._roll()
            return self._used >= self._limit

    def take(self) -> None:
        with self._lock:
            self._roll()
            self._used += 1

    def refund(self) -> None:
        with self._lock:
            self._roll()
            self._used = max(0, self._used - 1)


limiter = SlidingWindowLimiter(REVIEWS_PER_HOUR, WINDOW_SECONDS)
daily_budget = DailyBudget(DAILY_REVIEW_BUDGET)


def limit_per_client(request: Request) -> None:
    client_ip = request.client.host if request.client else "unknown"
    wait = limiter.check(client_ip)
    if wait:
        raise HTTPException(
            status_code=429,
            detail="Too many reviews. Please try again later.",
            headers={"Retry-After": str(wait)},
        )