import pytest

from app import ai
from app.config import get_settings
from tests.conftest import NOTES

SOUND = b"RIFF\x24\x00\x00\x00WAVEfmt " + b"\x00" * 60


@pytest.fixture
def listener(monkeypatch):
    """Pretends to be the AI that writes down a recording."""
    asked = []

    def ask_json(schema, contents, *_, **__):
        asked.append(contents)
        return schema(text=" Why is it green? "), "gemini-test"

    monkeypatch.setattr(type(get_settings()), "ai_enabled", property(lambda self: True))
    monkeypatch.setattr(ai, "ask_json", ask_json)
    return asked


def test_a_recording_becomes_text(client, listener):
    r = client.post("/api/hear?lang=ta", content=SOUND)
    assert r.status_code == 200 and r.json() == {"text": "Why is it green?"}
    assert "Tamil" in listener[0][0] and listener[0][1].inline_data.data == SOUND


def test_other_files_and_long_recordings_are_refused(client, listener):
    assert client.post("/api/hear", content=b"not a sound").status_code == 422
    assert client.post("/api/hear", content=SOUND + b"\x00" * 700_000).status_code == 413
    assert client.post("/api/hear?lang=xx", content=SOUND).status_code == 422
    assert not listener


def test_without_ai_the_student_is_told_to_type(client):
    assert client.post("/api/hear", content=SOUND).status_code == 503


def test_doubts_and_explanations_come_in_the_students_language(client, classroom, monkeypatch):
    code, token = classroom["code"], classroom["teacher_token"]
    client.post(f"/api/classrooms/{code}/lesson", data={"notes": NOTES}, headers={"x-teacher-token": token})
    told = []
    monkeypatch.setattr(ai, "answer", lambda q, e, lang: told.append(lang) or f"answer in {lang}")
    monkeypatch.setattr(ai, "explain", lambda *a: told.append(a[-1]) or (f"again in {a[-1]}", "test"))

    def ask(**lang):
        return client.post(f"/api/classrooms/{code}/ask",
                           json={"student": "Sara", "question": "What is chlorophyll?", **lang}).json()["answer"]

    def explain(**lang):
        return client.post(f"/api/classrooms/{code}/explain", json={"scene": 0, **lang}).json()["text"]

    # Asked twice each: every language is written once, and one never gets another's answer.
    for say in (ask, explain):
        told.clear()
        first, tamil = say(), say(lang="ta")
        assert (say(), say(lang="ta")) == (first, tamil)
        assert len(told) == 2 and "English" in told[0] and "Tamil" in told[1] and first != tamil
