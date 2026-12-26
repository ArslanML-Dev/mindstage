import copy
import json
import re

import pytest
from sqlalchemy import text

from app import ai
from app.config import get_settings
from app.db import engine
from app.languages import in_script
from tests.conftest import NOTES


@pytest.fixture
def made(client, classroom):
    """A class with a lesson, made before the pretend AI is switched on."""
    code, token = classroom["code"], classroom["teacher_token"]
    r = client.post(f"/api/classrooms/{code}/lesson", data={"notes": NOTES}, headers={"x-teacher-token": token})
    assert r.status_code == 200
    return code, r.json()["lesson"]


def tamil(text: str) -> str:
    """The same text with every English letter swapped for a Tamil one."""
    return re.sub("[A-Za-z]", lambda m: chr(0x0B95 + ord(m[0]) % 32), text)


def swapped(words):
    """The same for everything inside a lesson."""
    if isinstance(words, dict):
        return {k: swapped(v) for k, v in words.items()}
    return [swapped(w) for w in words] if isinstance(words, list) else tamil(words)


@pytest.fixture
def translator(monkeypatch):
    """Answers with the lesson it was given, every letter swapped, after `spoil` has had a go at it."""
    asked, spoil = [], []

    def call(prompt, *_, **__):
        asked.append(prompt)
        words = swapped(json.loads(prompt.split("<<<LESSON\n")[1].split("\nLESSON>>>")[0]))
        for s in words["scenes"]:
            s.pop("labels")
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
    assert [s["title"] for s in first["scenes"]] == [tamil(s["title"]) for s in lesson["scenes"]]


def test_moved_answers_and_lost_scenes_are_refused(client, made, translator):
    def move_options(w):
        w["scenes"][0]["mcqs"][0]["options"].reverse()
    translator[1].extend([move_options, lambda w: w["scenes"].pop()])
    r = client.post(f"/api/classrooms/{made[0]}/said", json={"lang": "ta"})
    assert r.status_code == 200 and len(translator[0]) == 3 and len(r.json()["scenes"]) == len(made[1]["scenes"])


def test_english_letters_are_asked_for_again(client, made, translator):
    def in_english_letters(w):
        for s in w["scenes"]:
            s["story"] = "Adhyam ilai sooriya oli edukkum. " * 30
    translator[1].append(in_english_letters)
    r = client.post(f"/api/classrooms/{made[0]}/said", json={"lang": "ta"})
    assert r.status_code == 200 and len(translator[0]) == 2 and in_script("ta", [r.json()["scenes"][0]["story"]])


@pytest.mark.parametrize("lang, said, fine", [
    ("hi", "लाभ (profit) = SP - CP, यानी 5 रुपये", True), ("ta", "Profit percent kandupidikka", False),
    ("hi", "", False), ("ur", "پودا پانی لیتا ہے", True), ("en", "Water", True), ("ta", "पानी", False)])
def test_letters_of_a_language(lang, said, fine):
    assert in_script(lang, [said]) is fine


def test_a_lesson_still_being_written_waits(client, made, translator):
    with engine.begin() as db:
        db.execute(text("UPDATE lessons SET writing_until = now() + interval '1 minute'"))
    assert client.post(f"/api/classrooms/{made[0]}/said", json={"lang": "hi"}).status_code == 409 and not translator[0]


def test_other_languages_say_they_need_the_key(client, made):
    r = client.post(f"/api/classrooms/{made[0]}/said", json={"lang": "bn"})
    assert r.status_code == 422 and "GEMINI_API_KEY" in r.json()["detail"]
    assert client.post(f"/api/classrooms/{made[0]}/said", json={"lang": "xx"}).status_code == 422
