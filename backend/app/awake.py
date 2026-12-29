"""Keeps the free server awake while people are likely to need it.

Render's free plan stops a server that got no request for 15 minutes, and starting it again takes about half a
minute. So the server calls its own public address every ten minutes during Indian school hours, and for a while
after the last real visit at any other hour. It never does so round the clock: the free plan gives 750 hours a
month to all the services of the account together.
"""
import asyncio
import importlib
import logging
import os
import time
import urllib.request
from datetime import datetime, time as clock, timedelta, timezone

from fastapi.concurrency import run_in_threadpool

log = logging.getLogger("uvicorn.error")
IST = timezone(timedelta(hours=5, minutes=30))
OPENS, CLOSES = clock(8, 0), clock(20, 30)
EVERY = 600        # seconds between calls; Render's limit is 900
AFTER_USE = 2700   # stay up this long after the last real visit
_used = time.monotonic()


def visited() -> None:
    """Called for every request that is not a health check."""
    global _used
    _used = time.monotonic()


def should_stay(at: datetime, idle: float) -> bool:
    return OPENS <= at.astimezone(IST).time() < CLOSES or idle < AFTER_USE


def _call(url: str) -> None:
    urllib.request.urlopen(url, timeout=30).close()


async def keep_awake() -> None:
    home = os.environ.get("RENDER_EXTERNAL_URL")  # only set on Render
    while home:
        await asyncio.sleep(EVERY)
        if should_stay(datetime.now(IST), time.monotonic() - _used):
            try:
                await run_in_threadpool(_call, f"{home}/api/health")
            except OSError as e:  # the next round tries again
                log.warning("could not call the server itself: %s", e)


async def warm_up() -> None:
    """Load the AI library once the first requests are through. It is large, and otherwise the first teacher waits for it."""
    await asyncio.sleep(2)
    await run_in_threadpool(importlib.import_module, "google.genai")
