"""Small in-memory sliding-window rate limiter, so nobody can burn the Gemini quota or flood the database.

Limits are per instance. With more than one instance, each enforces its own window, which still caps
abuse at (instances x limit); swap the deque store for Redis INCR+EXPIRE to make it global.
"""
import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException

# (max requests, window in seconds). Class actions are limited per class code, not per IP, because
# students on school Wi-Fi share one public IP.
LIMITS = {
    "create_classroom": (120, 60),    # whole server
    "create_classroom_ip": (10, 60),  # per client IP, so one bot can't take the whole budget
    "lesson": (6, 60),                # per class; each call is a Gemini generation
    "ask": (40, 60),                  # per class; each call is an embedding + a Gemini answer
    "explain": (40, 60),              # per class
    "insights": (6, 60),              # per class; each call is one Gemini report
    "said": (24, 60),                 # per class; one Gemini translation per lesson and language, then cached
    "cue": (20, 60),                  # per class; one Gemini call per scene, then cached
    "challenge": (4, 60),             # per class; one Gemini call per lesson, then cached             # per class; one Gemini translation of the lesson
    "coach": (30, 60),                # per class; one Gemini call per wrong option, then cached
    "review": (60, 60),               # per student: one revision answer a second is already guessing
    "review_class": (1200, 60),       # per class, so made-up students can't flood the table
    "progress": (60, 60),             # per student
    "progress_ip": (600, 60),         # per client IP; generous, a school shares one
    "overview_ip": (60, 60),          # per client IP
    "auth": (300, 60),                # whole server: sign-up, sign-in and password reset
    "auth_ip": (120, 60),             # per client IP; two classrooms signing in at once from one school
    "auth_email": (10, 900),          # per account, right or wrong, so a password can't be guessed
    "ink": (600, 60),                 # per class; one call per stroke while a teacher draws
    "draw_task": (20, 60),            # per class
    "sketch": (60, 60),               # per student; sent when they pause
    "sketch_class": (3000, 60),       # per class
    "sketch_check": (30, 60),         # per class; one Gemini call that looks at a drawing
    "marks": (120, 60),               # per class; saving marks
    "study": (60, 60),                # whole server: hints and chapter plans, one Gemini call each
    "study_ip": (40, 60),             # per client IP; a school shares one
    "hear": (60, 60),                 # whole server: speech to text, one Gemini call each
    "hear_ip": (30, 60),              # per client IP; a school shares one
    "claim": (20, 60),                # per account
    # Per IP, but generous: a whole school can share one NAT address, so 60 students join from one IP.
    "ws_connect_ip": (240, 60),       # live connections opened per client IP
}

_hits: dict[str, deque] = defaultdict(deque)
_lock = Lock()


def allow(action: str, key: str = "") -> bool:
    """Record one hit and return False if `action` for `key` is over its limit in the last window."""
    limit, window = LIMITS[action]
    now = time.monotonic()
    with _lock:
        hits = _hits[f"{action}:{key}"]
        while hits and now - hits[0] > window:
            hits.popleft()
        if len(hits) >= limit:
            return False
        hits.append(now)
        if len(_hits) > 50_000:  # keep memory bounded under a flood of distinct keys
            for k in [k for k, v in _hits.items() if not v][:10_000]:
                _hits.pop(k, None)
        return True


def check(action: str, key: str = "") -> None:
    """Raise 429 if `action` for `key` was used more than its limit in the last window."""
    if not allow(action, key):
        raise HTTPException(429, "Too many requests right now. Wait a minute and try again.")


def reset() -> None:
    """Forget all counts (used by tests)."""
    with _lock:
        _hits.clear()


class TokenBucket:
    """Per-WebSocket message budget: `rate` messages per second with bursts up to `burst`."""

    def __init__(self, rate: float = 5.0, burst: int = 20):
        self.rate, self.burst = rate, burst
        self.tokens, self.last = float(burst), time.monotonic()

    def take(self) -> bool:
        now = time.monotonic()
        self.tokens = min(self.burst, self.tokens + (now - self.last) * self.rate)
        self.last = now
        if self.tokens >= 1:
            self.tokens -= 1
            return True
        return False
