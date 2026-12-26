"""A tamper-evident log of what happened to accounts: sign-ins, password changes, deletions.

Each row holds a hash of itself and of the row before it, so changing or removing one breaks every row after it.
With FIELD_KEY set the hash also needs that key, which is not in the database. The database refuses edits as well
(triggers in migration 0007). No names, emails or IP addresses: only the account's number.

Check the whole chain with `python -m app.audit`.
"""
import hashlib
import hmac
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import get_settings
from .db import AuditLog, SessionLocal, now

_LOCK = 7_301_944  # any fixed number: rows are chained one at a time


def _text(prev: str, at: datetime, user_id: int | None, event: str, detail: str) -> bytes:
    return "\x1f".join((prev, at.astimezone(timezone.utc).isoformat(), str(user_id), event, detail)).encode()


def _keyed(text: bytes) -> str | None:
    key = get_settings().field_key
    return hmac.new(key.encode(), text, hashlib.sha256).hexdigest() if key else None


def record(db: Session, event: str, user_id: int | None, detail: str = "") -> None:
    """Add a row. It is saved with the caller's commit, so the log and the change it describes can't disagree."""
    db.execute(select(func.pg_advisory_xact_lock(_LOCK)))
    prev = db.scalar(select(AuditLog.hash).order_by(AuditLog.id.desc()).limit(1)) or "0" * 64
    at, detail = now(), detail[:80]
    text = _text(prev, at, user_id, event, detail)
    db.add(AuditLog(at=at, user_id=user_id, event=event, detail=detail, prev_hash=prev,
                    hash=_keyed(text) or hashlib.sha256(text).hexdigest()))
    db.flush()


def first_broken(db: Session) -> int | None:
    """The id of the first row that doesn't fit the chain, or None when the log is whole."""
    prev, keyed = "0" * 64, False
    for row in db.scalars(select(AuditLog).order_by(AuditLog.id).execution_options(yield_per=500)):
        text = _text(prev, row.at, row.user_id, row.event, row.detail)
        with_key = _keyed(text) == row.hash
        # Rows from before the key was set have a plain hash. After the first keyed row, a plain one is a forgery.
        if row.prev_hash != prev or not (with_key or (not keyed and hashlib.sha256(text).hexdigest() == row.hash)):
            return row.id
        prev, keyed = row.hash, keyed or with_key
    return None


if __name__ == "__main__":
    with SessionLocal() as session:
        broken = first_broken(session)
    print("The audit log is whole." if broken is None else f"The audit log was changed at row {broken}.")
    raise SystemExit(broken is not None)
