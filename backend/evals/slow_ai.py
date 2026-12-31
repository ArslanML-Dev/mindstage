"""The normal server in demo mode, except that every AI call takes as long as the real one did.

    uvicorn evals.slow_ai:app --port 8000

Nothing is sent to Gemini. Waiting times are drawn from the real answers in evals/results/answers.json, so the threads,
queues and database connections are held for as long as they are on the live site.
"""
import json
import random
import time
from pathlib import Path

from app import ai
from app.main import app  # noqa: F401  (uvicorn serves this)

SAVED = json.loads((Path(__file__).parent / "results" / "answers.json").read_text(encoding="utf-8"))["answers"]
SECONDS = [a["seconds"] for a in SAVED if a["status"] == 200 and a["day"] == max(b["day"] for b in SAVED)]  # the newest version
EMBED = 0.4  # part of each wait that is the search (its embedding call); the rest is the answer
draw = random.Random(7)


def slowed(fn, seconds):
    def call(*args, **kwargs):
        time.sleep(seconds())
        return fn(*args, **kwargs)
    return call


assert not ai.get_settings().ai_enabled, "Run this without GEMINI_API_KEY."
ai.embed = slowed(ai.embed, lambda: EMBED)
ai.answer = slowed(ai.answer, lambda: max(draw.choice(SECONDS) - EMBED, .2))
ai.explain = slowed(ai.explain, lambda: max(draw.choice(SECONDS) - EMBED, .2))
