"""Ready-made lessons, the 3D model list, waking up and staying awake."""
import json
import re
from datetime import datetime, timezone
from pathlib import Path

import pytest
from pydantic import ValidationError

from app import awake, ready, start
from app.library import MODELS
from app.schemas import Lesson, Scene

WEB = Path(__file__).resolve().parents[2] / "frontend"


def test_model_names_are_the_ones_the_browser_draws():
    source = (WEB / "lib" / "models.ts").read_text(encoding="utf-8")
    for block in re.split(r'\n  id: "', source)[1:]:
        assert tuple(re.findall(r'(?:\bP|planet)\(\["([^"]+)"', block)) == MODELS[block.split('"')[0]]


def test_ready_lessons_are_valid_and_the_same_in_the_browser():
    topics = json.loads((Path(__file__).resolve().parents[2] / "frontend/lib/ready-topics.json").read_text(encoding="utf-8"))
    files = sorted(ready.FOLDER.glob("*.json"))
    assert len(files) >= 8
    for file in files:
        data = json.loads(file.read_text(encoding="utf-8"))
        assert Lesson.model_validate(data["lesson"]).model_dump(by_alias=True) == data["lesson"]
        assert file.read_bytes() == (WEB / "public" / "ready" / file.name).read_bytes()
        assert all(ready.lesson_for(name) for name in data["asked_as"])
        assert topics[data["id"]] == data["asked_as"]
    assert ready.lesson_for("How does the heart beat?").topic == "How the heart beats"
    assert ready.lesson_for("Heart failure") is None


def test_a_ready_topic_opens_at_once_with_the_code_the_browser_picked(client):
    key = {"Idempotency-Key": "ready-lesson-test-1"}
    room = client.post("/api/classrooms", json={"title": "Volcanoes", "code": "ABCD23"}, headers=key).json()
    assert room["code"] == "ABCD23"
    other = client.post("/api/classrooms", json={"title": "Volcanoes", "code": "ABCD23"}).json()
    assert other["code"] != "ABCD23"
    out = client.post("/api/classrooms/ABCD23/lesson", data={"topic": "How a volcano erupts", "early": "true"},
                      headers={"X-Teacher-Token": room["teacher_token"]}).json()
    assert out["engine"] == "ready" and out["lesson"]["scenes"][0]["visual"]["type"] == "model"
    assert client.post("/api/classrooms", json={"title": "x", "code": "abc"}).status_code == 422


def test_a_model_keeps_only_parts_it_has():
    scene = {"title": "The heart", "story": "It beats.", "mcqs": [{"question": "q", "options": ["a", "b", "c", "d"], "answer_index": 0}],
             "visual": {"type": "model", "id": "solar", "parts": [{"name": "sun", "note": "A star."}, {"name": "Pluto", "note": "No."}]}}
    parts = Scene.model_validate(scene).visual.parts
    assert [p.name for p in parts] == ["The Sun"]
    scene["visual"]["id"] = "teapot"
    with pytest.raises(ValidationError):
        Scene.model_validate(scene)


def test_the_server_knows_when_the_database_is_current():
    assert start.newest() == sorted(p.name[:4] for p in (start.HERE / "alembic" / "versions").glob("0*.py"))[-1]
    assert start.is_current()


def test_awake_in_school_hours_and_after_use():
    at = lambda h, m=0: datetime(2026, 1, 5, h, m, tzinfo=timezone.utc)
    assert awake.should_stay(at(2, 30), 9999) and awake.should_stay(at(14, 59), 9999)
    assert not awake.should_stay(at(15, 0), 9999) and not awake.should_stay(at(22), 9999)
    assert awake.should_stay(at(22), 60)


def test_a_silent_model_does_not_keep_anyone_waiting(monkeypatch):
    import time
    from google.genai import errors  # noqa: F401 -- loaded here so that it isn't timed
    from app import ai
    monkeypatch.setattr(ai, "_stalled", {})
    answer = lambda model: time.sleep(1.5) or "late" if model == "slow" else "quick"
    began = time.monotonic()
    assert ai._try_models(["slow", "fast"], answer, hedge=0.1) == ("quick", "fast")
    assert time.monotonic() - began < 1
    assert ai._try_models(["slow", "fast"], answer, hedge=0.1) == ("quick", "fast")  # and it goes last next time
