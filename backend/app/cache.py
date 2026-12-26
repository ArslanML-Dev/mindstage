"""Shared AI response cache in Postgres, so every server instance reuses the same Gemini answers.

Forty students tapping "explain simpler" on one scene costs one Gemini call, not forty.
"""
import hashlib
from datetime import timedelta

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
