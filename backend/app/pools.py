"""Slow AI work gets its own threads, so it can't use up the ones that live classes answer on.

FastAPI runs every ordinary route on one shared set of 40 threads. Forty students asking a doubt together would
take them all for up to 20 seconds, and nobody's quiz answer would get through. Lessons and short answers each have
their own limit here. When too many are already waiting, new ones are told to come back instead of piling up.
"""
import functools

import anyio
import anyio.to_thread
from fastapi import HTTPException

SIZES = {"lesson": 8, "answer": 24}  # threads
MOST_WAITING = {"lesson": 16, "answer": 120}
_limits: dict[str, anyio.CapacityLimiter] = {}


async def run(pool: str, work):
    """Run `work` on the pool's own threads, or answer 503 when its queue is full."""
    limit = _limits.setdefault(pool, anyio.CapacityLimiter(SIZES[pool]))
    if limit.statistics().tasks_waiting >= MOST_WAITING[pool]:
        raise HTTPException(503, "A lot of people are asking right now. Try again in a few seconds.",
                            headers={"Retry-After": "10"})
    return await anyio.to_thread.run_sync(work, limiter=limit)


def slow(pool: str):
    """Put under @router.post on an ordinary `def` route that waits for the AI."""
    def wrap(route):
        @functools.wraps(route)
        async def on_pool(*args, **kwargs):
            return await run(pool, functools.partial(route, *args, **kwargs))
        return on_pool
    return wrap
