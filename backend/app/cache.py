"""Shared AI response cache in Postgres, so every server instance reuses the same Gemini answers.

Forty students tapping "explain simpler" on one scene costs one Gemini call, not forty.
"""
import hashlib
from contextlib import contextmanager
from datetime import timedelta
from threading import Lock

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from .db import AICache, now, release

TTL = timedelta(days=7)


def make_key(*parts: object) -> str:
    """A fixed-length key from any parts (class, lesson, scene, style, question...)."""
    return hashlib.sha256("\x1f".join(str(p) for p in parts).encode()).hexdigest()


def get(db: Session, key: str) -> dict | None:
    """Return a cached value younger than TTL, or None. A miss means the AI is asked next, so the connection goes back."""
    row = db.scalar(select(AICache).where(AICache.key == key, AICache.created_at > now() - TTL))
    if not row:
        release(db)
    return row.value if row else None


_turns: dict[str, list] = {}  # key -> [lock, how many are using it]
_guard = Lock()


@contextmanager
def turn(db: Session, key: str):
    """The cached value, or None for exactly one caller at a time, who should then make it and `put` it. When a class
    taps the same button together, the first request asks the AI and the others wait for its answer. If the first one
    fails, the next in line tries. Per server: a second server would ask once more, which is fine."""
    hit = get(db, key)
    if hit is not None:
        yield hit
        return
    with _guard:
        mine = _turns.setdefault(key, [Lock(), 0])
        mine[1] += 1
    try:
        with mine[0]:
            yield get(db, key)
    finally:
        with _guard:
            mine[1] -= 1
            if not mine[1]:
                _turns.pop(key, None)


def put(db: Session, key: str, value: dict) -> None:
    """Store a value; a concurrent writer with the same key wins harmlessly."""
    db.execute(insert(AICache).values(key=key, value=value, created_at=now()).on_conflict_do_update(
        index_elements=[AICache.key], set_={"value": value, "created_at": now()}))
    db.commit()


def prune(db: Session) -> int:
    """Delete expired entries; returns how many were removed."""
    n = db.execute(delete(AICache).where(AICache.created_at <= now() - TTL)).rowcount
    db.commit()
    return n
