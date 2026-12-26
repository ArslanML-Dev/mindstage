import copy
import json

import pytest
from sqlalchemy import text

from app import ai
from app.config import get_settings
from app.db import engine
from tests.conftest import NOTES


@pytest.fixture
def made(client, classroom):
    """A class with a lesson, made before the pretend AI is switched on."""
    code, token = classroom["code"], classroom["teacher_token"]
    r = client.post(f"/api/classrooms/{code}/lesson", data={"notes": NOTES}, headers={"x-teacher-token": token})
    assert r.status_code == 200
    return code, r.json()["lesson"]


@pytest.fixture
def translator(monkeypatch):
    """Answers with the lesson it was given, every word marked, after `spoil` has had a go at it."""
    asked, spoil = [], []

    def call(prompt, *_, **__):
        asked.append(prompt)
        words = json.loads(prompt.split("<<<LESSON\n")[1].split("\nLESSON>>>")[0])
        for s in words["scenes"]:
            s.pop("labels")
            s["title"], s["story"] = f"ta {s['title']}", f"ta {s['story']}"
        if spoil:
            spoil.pop(0)(words)
        return copy.deepcopy(words), "gemini-test"

    monkeypatch.setattr(type(get_settings()), "ai_enabled", property(lambda self: True))
    monkeypatch.setattr(ai, "_json_call", call)
    return asked, spoil


def test_a_lesson_is_translated_once_for_the_class(client, made, translator):
    code, lesson = made
    first = client.post(f"/api/classrooms/{code}/said", json={"lang": "ta"}).json()
    again = client.post(f"/api/classrooms/{code}/said", json={"lang": "ta"}).json()
    assert first == again and len(translator[0]) == 1 and "Tamil" in translator[0][0]
    assert [s["title"] for s in first["scenes"]] == [f"ta {s['title']}" for s in lesson["scenes"]]


def test_moved_answers_and_lost_scenes_are_refused(client, made, translator):
    def move_options(w):
        w["scenes"][0]["mcqs"][0]["options"].reverse()
    translator[1].extend([move_options, lambda w: w["scenes"].pop()])
    r = client.post(f"/api/classrooms/{made[0]}/said", json={"lang": "hi"})
    assert r.status_code == 200 and len(translator[0]) == 3 and len(r.json()["scenes"]) == len(made[1]["scenes"])


def test_a_lesson_still_being_written_waits(client, made, translator):
    with engine.begin() as db:
        db.execute(text("UPDATE lessons SET writing_until = now() + interval '1 minute'"))
    assert client.post(f"/api/classrooms/{made[0]}/said", json={"lang": "hi"}).status_code == 409 and not translator[0]


def test_other_languages_say_they_need_the_key(client, made):
    r = client.post(f"/api/classrooms/{made[0]}/said", json={"lang": "bn"})
    assert r.status_code == 422 and "GEMINI_API_KEY" in r.json()["detail"]
    assert client.post(f"/api/classrooms/{made[0]}/said", json={"lang": "xx"}).status_code == 422
