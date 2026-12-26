"""Clears out what has expired: old AI answers, sign-ins and access tokens. Nothing a person made is deleted."""
import asyncio
import logging

from fastapi.concurrency import run_in_threadpool
from sqlalchemy import delete

from . import cache
from .db import AccessToken, SessionLocal, UserSession, now

log = logging.getLogger("uvicorn.error")
FIRST, EVERY = 300, 6 * 3600  # seconds


def tidy() -> dict[str, int]:
    with SessionLocal() as db:
        gone = {"ai_answers": cache.prune(db)}
        for name, model in (("access_tokens", AccessToken), ("sign_ins", UserSession)):
            gone[name] = db.execute(delete(model).where(model.expires_at < now())).rowcount
        db.commit()
    return gone


async def keep_tidy() -> None:
    wait = FIRST
    while True:
        await asyncio.sleep(wait)
        wait = EVERY
        try:
            log.info("tidied", extra={"data": await run_in_threadpool(tidy)})
        except Exception as e:  # the next round tries again
            log.warning("housekeeping failed: %s", " ".join(str(e).split())[:200])
