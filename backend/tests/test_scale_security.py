"""Scale and security: shared AI cache, ETags, hashed tokens, one answer per question, honeypot, headers."""
from sqlalchemy import func, select

from app.db import AICache, Classroom, SessionLocal
from tests.conftest import NOTES


def _lesson(client, classroom):
    code, token = classroom["code"], classroom["teacher_token"]
    r = client.post(f"/api/classrooms/{code}/lesson", data={"notes": NOTES}, headers={"x-teacher-token": token})
    assert r.status_code == 200
    return code, token


def test_teacher_token_is_stored_hashed(client, classroom):
    with SessionLocal() as db:
        stored = db.scalar(select(Classroom.teacher_token).where(Classroom.code == classroom["code"]))
    assert stored != classroom["teacher_token"] and len(stored) == 64
    _lesson(client, classroom)  # the plain token still works


def test_honeypot_blocks_bots(client):
    assert client.post("/api/classrooms", json={"title": "x", "website": "http://spam"}).status_code == 400


def test_lesson_etag_gives_304(client, classroom):
    code, _ = _lesson(client, classroom)
    first = client.get(f"/api/classrooms/{code}/lesson")
    again = client.get(f"/api/classrooms/{code}/lesson", headers={"if-none-match": first.headers["etag"]})
    assert first.status_code == 200 and again.status_code == 304 and again.content == b""


def test_explain_is_cached_for_the_whole_class(client, classroom):
    code, _ = _lesson(client, classroom)
    a = client.post(f"/api/classrooms/{code}/explain", json={"scene": 1, "style": "exam"}).json()
    b = client.post(f"/api/classrooms/{code}/explain", json={"scene": 1, "style": "exam"}).json()
    assert a == b
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(AICache)) == 1


def test_repeated_doubt_reuses_the_cached_answer(client, classroom):
    code, token = _lesson(client, classroom)
    for q in ("Why do plants need light?", "why do plants need LIGHT"):
        assert client.post(f"/api/classrooms/{code}/ask", json={"student": "A", "question": q}).status_code == 200
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(AICache)) == 1
    report = client.get(f"/api/classrooms/{code}/report", headers={"x-teacher-token": token}).json()
    assert len(report["doubts"]) == 2  # every doubt is still logged for the teacher


def test_only_first_answer_counts(client, classroom):
    code, token = _lesson(client, classroom)
    with client.websocket_connect(f"/ws/{code}?role=student&name=Aman") as s:
        s.receive_json()
        for choice in (0, 1, 2):
            s.send_json({"type": "answer", "scene": 0, "question": 0, "choice": choice})
            assert s.receive_json()["choice"] == 0
    report = client.get(f"/api/classrooms/{code}/report", headers={"x-teacher-token": token}).json()
    assert report["students"] == [{"name": "Aman", "answered": 1, "correct": report["students"][0]["correct"]}]


def test_names_are_cleaned(client, classroom):
    code, token = _lesson(client, classroom)
    with client.websocket_connect(f"/ws/{code}?role=teacher&token={token}") as t, \
            client.websocket_connect(f"/ws/{code}?role=student&name=%3Cscript%3EAman%00") as s:
        t.receive_json(), t.receive_json()
        assert t.receive_json() == {"type": "presence", "students": ["scriptAman"]}
        s.receive_json()


def test_security_headers_and_body_limit(client, classroom):
    r = client.get("/api/health")
    assert r.headers["x-content-type-options"] == "nosniff" and r.headers["x-frame-options"] == "DENY"
    big = client.post(f"/api/classrooms/{classroom['code']}/lesson", content=b"x",
                      headers={"content-length": str(50 * 1024 * 1024), "x-teacher-token": "t"})
    assert big.status_code == 413


def test_narration_english_and_hindi_in_demo_mode(client, classroom):
    code, _ = _lesson(client, classroom)
    en = client.post(f"/api/classrooms/{code}/narration", json={"lang": "en"}).json()
    lesson = client.get(f"/api/classrooms/{code}/lesson").json()["lesson"]
    assert len(en["scenes"]) == len(lesson["scenes"]) and en["scenes"][0].startswith(lesson["scenes"][0]["title"])
    hi = client.post(f"/api/classrooms/{code}/narration", json={"lang": "hi"})
    assert hi.status_code == 422 and "GEMINI_API_KEY" in hi.json()["detail"]


def test_cue_card_is_teacher_only_and_cached(client, classroom):
    code, token = _lesson(client, classroom)
    assert client.post(f"/api/classrooms/{code}/cue", json={"scene": 0}).status_code == 403
    a = client.post(f"/api/classrooms/{code}/cue", json={"scene": 0}, headers={"x-teacher-token": token})
    b = client.post(f"/api/classrooms/{code}/cue", json={"scene": 0}, headers={"x-teacher-token": token})
    assert a.status_code == 200 and a.json() == b.json()
    cue = a.json()["cue"]
    assert cue["say"] and cue["ask"] and cue["watch_for"] and a.json()["engine"] == "demo"
    assert client.post(f"/api/classrooms/{code}/cue", json={"scene": 9},
                       headers={"x-teacher-token": token}).status_code == 422


def test_challenge_round_says_it_needs_the_key_in_demo_mode(client, classroom):
    code, _ = _lesson(client, classroom)
    r = client.post(f"/api/classrooms/{code}/challenge")
    assert r.status_code == 422 and "GEMINI_API_KEY" in r.json()["detail"]


def test_lesson_from_same_notes_is_reused(client, monkeypatch):
    from app import ai
    calls = []
    demo = ai.generate_lesson

    def fake(text, from_topic=False):
        calls.append(text)
        lesson, _ = demo(text, from_topic)
        return lesson, "gemini-test"

    monkeypatch.setattr(ai, "generate_lesson", fake)
    for _ in range(2):
        room = client.post("/api/classrooms", json={"title": "Bio"}).json()
        r = client.post(f"/api/classrooms/{room['code']}/lesson", data={"notes": NOTES},
                        headers={"x-teacher-token": room["teacher_token"]})
        assert r.status_code == 200 and r.json()["engine"] == "gemini-test" and r.json()["chunks_indexed"] > 0
    assert len(calls) == 1  # the second class got the cached lesson, but its own notes index


def test_teacher_token_is_redacted_from_logs():
    import logging
    from app.security import RedactTokens
    rec = logging.LogRecord("uvicorn.error", logging.INFO, "", 0, '%s - "WebSocket %s" [accepted]',
                            ("1.2.3.4", "/ws/ABC123?role=teacher&token=s3cret"), None)
    RedactTokens().filter(rec)
    assert "s3cret" not in rec.getMessage() and "token=[redacted]" in rec.getMessage()
