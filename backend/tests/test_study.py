import base64

import pytest

from app import ai, study
from app.config import get_settings


@pytest.fixture
def gemini(monkeypatch):
    """Pretend there is a key, and answer with whatever the test queues up."""
    answers, asked = [], []

    def call(contents, *_, **__):
        asked.append(contents)
        return answers.pop(0), "gemini-test"

    monkeypatch.setattr(type(get_settings()), "ai_enabled", property(lambda self: True))
    monkeypatch.setattr(ai, "_json_call", call)
    return answers, asked


CHECK = {"question": "What is 3 x 4?", "options": ["7", "12", "34", "1"], "answer_index": 1, "why": "3 groups of 4."}
HELP = {"topic": "Multiplication", "idea": "Multiplying is adding in groups.", "hints": ["How many groups?", "Add 5 twice."], "answer": "5 + 5 = 10", "check": CHECK}


def period(minutes=(10, 20, 30)):
    return {"title": "Charge", "goal": "Explain charge", "steps": [{"minutes": m, "what": "Do this"} for m in minutes], "homework": ""}


def test_stuck_works_without_a_key(client):
    r = client.post("/api/study/stuck", json={"question": "Why is the sky blue?"})
    assert r.status_code == 200 and r.json()["engine"] == "demo" and len(r.json()["hints"]) == 3


def test_stuck_needs_a_question_or_a_photo(client):
    assert client.post("/api/study/stuck", json={"question": " "}).status_code == 422


def test_stuck_retries_bad_json_and_caches(client, gemini):
    answers, asked = gemini
    answers += [{"hints": "wrong"}, HELP]
    first = client.post("/api/study/stuck", json={"question": "What is 5 x 2?"}).json()
    again = client.post("/api/study/stuck", json={"question": "What is  5 x 2?"}).json()
    assert first == again and first["check"]["answer_index"] == 1 and len(asked) == 2


def test_stuck_allows_a_reply_without_hints(client, gemini):
    gemini[0].append({"idea": "This page helps with studies.", "hints": [], "answer": "", "check": None})
    assert client.post("/api/study/stuck", json={"question": "Tell me a joke"}).json()["hints"] == []


def test_stuck_rejects_a_file_that_is_not_a_photo(client, gemini):
    r = client.post("/api/study/stuck", json={"image": base64.b64encode(b"x" * 200).decode()})
    assert r.status_code == 422 and not gemini[1]


def test_plan_without_a_key_has_the_asked_periods(client):
    r = client.post("/api/study/plan", json={"chapter": "Electricity", "periods": 4, "minutes": 35}).json()
    assert len(r["periods"]) == 4 and all(sum(s["minutes"] for s in p["steps"]) == 35 for p in r["periods"])


def test_plan_retries_the_wrong_count_and_fixes_minutes(client, gemini):
    answers, _ = gemini
    answers += [{"periods": [period()]}, {"periods": [period(), period((1, 1, 1, 90))]}]
    r = client.post("/api/study/plan", json={"chapter": "Electricity", "periods": 2, "minutes": 40}).json()
    assert [sum(s["minutes"] for s in p["steps"]) for p in r["periods"]] == [40, 40]


def test_plan_swaps_one_period(client, gemini):
    answers, asked = gemini
    answers.append({"periods": [period()]})
    r = client.post("/api/study/plan", json={"chapter": "Electricity", "periods": 5, "swap": 2, "titles": ["A", "B", "C"]}).json()
    assert len(r["periods"]) == 1 and "replace number 3" in asked[0]


def test_lesson_takes_a_level(client, classroom, monkeypatch):
    seen = []
    real = ai.generate_lesson
    monkeypatch.setattr(ai, "generate_lesson", lambda *a: seen.append(a) or real(*a))
    head = {"x-teacher-token": classroom["teacher_token"]}
    url = f"/api/classrooms/{classroom['code']}/lesson"
    assert client.post(url, data={"topic": "Gravity", "level": "6-8"}, headers=head).status_code == 200
    assert seen[0][2] == study.LEVELS["6-8"]
    assert client.post(url, data={"topic": "Gravity", "level": "nonsense"}, headers=head).status_code == 422


def test_basics_come_with_a_question_each_and_are_cached(client, gemini):
    answers, asked = gemini
    half = {"name": "பின்னம்", "lesson": "Fractions as parts of a whole", "check": {**CHECK, "question": "50-இல் பாதி எவ்வளவு?"}}
    answers += [{"basics": []}, {"basics": [{**half, "recall": "பாதி என்பது இரண்டு சம பங்குகளில் ஒன்று."}] * 3}]
    first = client.post("/api/study/basics", json={"topic": "Percentages", "level": "9-10", "lang": "ta"}).json()
    again = client.post("/api/study/basics", json={"topic": " percentages ", "level": "9-10", "lang": "ta"}).json()
    assert first == again and len(first["basics"]) == 3 and len(asked) == 2 and "Tamil" in asked[0]


def test_basics_work_without_a_key(client):
    r = client.post("/api/study/basics", json={"topic": "Percentages"})
    assert r.status_code == 200 and r.json()["engine"] == "demo"
