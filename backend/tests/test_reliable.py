"""Retries that don't repeat work, one AI call for a whole class, separate threads for the AI, and what gets logged."""
import json
import logging
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import pytest
from sqlalchemy import func, select

from app import ai, housekeeping, observe, pools
from app.db import AccessToken, Classroom, Review, SessionLocal, now
from tests.conftest import NOTES
from tests.test_accounts import KEY, sign_up

ONCE = {"idempotency-key": "0123456789abcdef0123"}


def test_a_class_is_made_once_however_often_the_request_arrives(client):
    first = client.post("/api/classrooms", json={"title": "9A"}, headers=ONCE).json()
    again = client.post("/api/classrooms", json={"title": "9A"}, headers=ONCE).json()
    other = client.post("/api/classrooms", json={"title": "9A"}).json()
    assert first["code"] == again["code"] != other["code"]
    lesson = lambda t: client.post(f"/api/classrooms/{first['code']}/lesson", data={"notes": NOTES}, headers={"x-teacher-token": t})  # noqa: E731
    assert lesson(first["teacher_token"]).status_code == 403 and lesson(again["teacher_token"]).status_code == 200
    _, auth, _ = sign_up()  # the same key from someone else is a different request
    assert client.post("/api/classrooms", json={"title": "9A"}, headers={**auth, **ONCE}).json()["code"] != first["code"]


def test_a_revision_answer_counts_once(client, classroom):
    made = client.post(f"/api/classrooms/{classroom['code']}/lesson", data={"notes": NOTES},
                       headers={"x-teacher-token": classroom["teacher_token"]}).json()
    body = {"lesson_id": made["lesson_id"], "scene": 0, "question": 0, "choice": 0}
    sent = [client.post(f"/api/classrooms/{classroom['code']}/review", json=body, headers={"x-student-key": KEY, **ONCE}) for _ in range(3)]
    assert len({r.text for r in sent}) == 1 and sent[0].status_code == 200
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Review)) == 1


def test_a_class_tapping_together_costs_one_ai_call(client, classroom, monkeypatch):
    client.post(f"/api/classrooms/{classroom['code']}/lesson", data={"notes": NOTES}, headers={"x-teacher-token": classroom["teacher_token"]})
    calls = []
    monkeypatch.setattr(ai, "explain", lambda *a: (calls.append(1), time.sleep(0.3), ("Simply put", "test"))[2])
    with client, ThreadPoolExecutor(12) as many:
        texts = list(many.map(lambda _: client.post(f"/api/classrooms/{classroom['code']}/explain", json={"scene": 0}).json()["text"], range(12)))
    assert texts == ["Simply put"] * 12 and len(calls) == 1


def test_too_many_waiting_are_told_to_come_back(client, monkeypatch):
    monkeypatch.setitem(pools.MOST_WAITING, "answer", 0)
    r = client.post("/api/study/stuck", json={"question": "Why does ice float?"})
    assert r.status_code == 503 and r.headers["retry-after"] == "10"


def test_the_ai_is_left_alone_after_three_failures(monkeypatch):
    calls = []

    def fail(models, fn):
        calls.append(1)
        raise ai.AIError("overloaded")
    monkeypatch.setattr(ai, "_try_models", fail)
    monkeypatch.setattr(ai, "_failed", {})
    for _ in range(5):
        with pytest.raises(ai.AIError):
            ai._call(["m"], None)
    assert len(calls) == 3
    monkeypatch.setattr(ai, "OPEN_SECONDS", 0)
    monkeypatch.setattr(ai, "_try_models", lambda models, fn: "fine")
    assert ai._call(["m"], None) == "fine" and not ai._failed


def test_ready_asks_the_database(client):
    assert client.get("/api/ready").json() == {"status": "ready"}


def test_classes_come_in_pages(client):
    b, auth, _ = sign_up()
    codes = [b.post("/api/classrooms", json={"title": str(i)}, headers=auth).json()["code"] for i in range(5)][::-1]
    page = lambda q: [c["code"] for c in b.get(f"/api/account/classes?{q}", headers=auth).json()]  # noqa: E731
    assert page("limit=2") == codes[:2] and page(f"limit=2&before={codes[1]}") == codes[2:4] and page("") == codes


def test_logs_have_a_request_id_and_no_class_code(client, classroom, caplog):
    observe.log.disabled = False  # the migrations' logging setup turns it off in tests
    with caplog.at_level(logging.INFO, "uvicorn.error"):
        r = client.get(f"/api/classrooms/{classroom['code']}")
    record = next(x for x in caplog.records if x.getMessage() == "request")
    line = json.loads(observe.JsonLines().format(record))
    assert line["route"] == "GET /api/classrooms/{code}" and line["status"] == 200 and r.headers["x-request-id"]
    assert classroom["code"] not in json.dumps(line)
    assert observe.percentile(range(1, 101), 0.95) == 96


def test_housekeeping_only_removes_what_expired():
    b, auth, _ = sign_up()
    b.post("/api/classrooms", json={"title": "9A"}, headers=auth)
    with SessionLocal() as db:
        db.scalar(select(AccessToken)).expires_at = now() - timedelta(minutes=1)
        db.commit()
    assert housekeeping.tidy() == {"ai_answers": 0, "access_tokens": 1, "sign_ins": 0}
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Classroom)) == 1


def test_uploads_still_work_from_the_lesson_pool(client, classroom):
    r = client.post(f"/api/classrooms/{classroom['code']}/lesson", files={"file": ("n.txt", NOTES.encode(), "text/plain")},
                    data={"early": "true"}, headers={"x-teacher-token": classroom["teacher_token"]})
    assert r.status_code == 200 and r.json()["lesson"]["scenes"]
