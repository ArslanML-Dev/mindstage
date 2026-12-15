"""Small in-memory rate limiter, so nobody can burn the Gemini quota or flood the database."""
import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException

# (max requests, window in seconds). Ask is per class, so one class can't starve another.
LIMITS = {
    "create_classroom": (30, 60),  # whole server
    "lesson": (6, 60),             # per class; each call is a Gemini generation
    "ask": (40, 60),               # per class; each call is an embedding + a Gemini answer
    "explain": (40, 60),           # per class; each call is an embedding + a Gemini re-explanation
    "insights": (6, 60),           # per class; each call is one Gemini report
}

_hits: dict[str, deque] = defaultdict(deque)
_lock = Lock()


def check(action: str, key: str = "") -> None:
    """Raise 429 if `action` for `key` was used more than its limit in the last window."""
    limit, window = LIMITS[action]
    now = time.monotonic()
    with _lock:
        hits = _hits[f"{action}:{key}"]
        while hits and now - hits[0] > window:
            hits.popleft()
        if len(hits) >= limit:
            raise HTTPException(429, "Too many requests right now. Wait a minute and try again.")
        hits.append(now)


def reset() -> None:
    """Forget all counts (used by tests)."""
    with _lock:
        _hits.clear()
