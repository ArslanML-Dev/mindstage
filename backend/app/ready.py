"""Lessons that are already written, for the topics the site itself suggests. No AI is asked, so they open at once
and never fail. The browser has the same files (`frontend/public/ready`), so it can show one while the server wakes."""
import json
from functools import lru_cache
from pathlib import Path

from .schemas import Lesson

ENGINE = "ready"
FOLDER = Path(__file__).parent / "ready_lessons"
_SMALL = {"the", "a", "an", "of", "in", "our", "and", "how", "why", "what", "is", "are", "do", "does", "to", "me", "explain", "about", "work", "works"}


def plain(topic: str) -> str:
    """"How does the heart beat?" and "how the heart beats" are the same topic."""
    words = "".join(c if c.isalnum() else " " for c in topic.lower()).split()
    return " ".join(w.removesuffix("s") for w in words if w not in _SMALL)


@lru_cache
def _all() -> dict[str, tuple[str, dict]]:
    found = {}
    for file in sorted(FOLDER.glob("*.json")):
        data = json.loads(file.read_text(encoding="utf-8"))
        for name in data["asked_as"]:
            found[plain(name)] = (file.stem, data["lesson"])
    return found


def lesson_for(topic: str) -> Lesson | None:
    hit = _all().get(plain(topic))
    return Lesson.model_validate(hit[1]) if hit else None
