"""The learning loop: class answers -> weak topics -> each student's plan -> progress the teacher can see."""
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import text

from app.db import engine
from app.progress import Attempt, replay, student_status
from tests.conftest import NOTES

T0 = datetime(2026, 1, 1, tzinfo=timezone.utc)
AMAN, SARA = "A" * 20, "B" * 20


def at(day: float, correct: bool) -> Attempt:
    return Attempt(T0 + timedelta(days=day), correct)


def test_replay_moves_cards_through_the_boxes():
    assert replay([]).due is None                                   # never answered: due now
    assert replay([at(0, True)]).box == 1                           # right in class: back tomorrow
    assert replay([at(0, True)], lost=True).box == 0                # right but lost: maybe a guess
    wrong = replay([at(0, False)])
    assert wrong.box == 0 and wrong.due == T0
    climbed = replay([at(0, False), at(0, True), at(1, True), at(4, True)])
    assert climbed.box == 3 and climbed.due == T0 + timedelta(days=11)
    assert replay([at(0, True), at(1, True), at(4, False)]).box == 0  # one miss starts again


def test_answering_early_does_not_climb():
    crammed = replay([at(0, True), at(0.1, True), at(0.2, True), at(0.3, True)])
    assert crammed.box == 1 and crammed.due == T0 + timedelta(days=1)


def test_status_waits_for_enough_evidence():
    assert student_status(0, 2, 0) == "early"
    assert student_status(1, 5, 0) == "help"
    assert student_status(5, 5, 0) == "ok"
    assert student_status(3, 3, 3) == "watch"  # "I'm lost" taps count against right answers


def make_class(client, title="Biology 9A"):
    room = client.post("/api/classrooms", json={"title": title}).json()
    out = client.post(f"/api/classrooms/{room['code']}/lesson", data={"notes": NOTES},
                      headers={"x-teacher-token": room["teacher_token"]}).json()
    return room, out


def answer_all(client, code, lesson, name, key, right: bool, lost_scene: int | None = None):
    with client.websocket_connect(f"/ws/{code}?name={name}&key={key}") as ws:
        ws.receive_json()
        for si, sc in enumerate(lesson["scenes"]):
            for qi, q in enumerate(sc["mcqs"]):
                choice = q["answer_index"] if right else (q["answer_index"] + 1) % 4
                ws.send_json({"type": "answer", "scene": si, "question": qi, "choice": choice})
                assert ws.receive_json()["correct"] is right
        if lost_scene is not None:
            ws.send_json({"type": "lost", "scene": lost_scene})
            ws.send_json({"type": "answer", "scene": 0, "question": 0, "choice": 0})  # flush: wait for a reply
            ws.receive_json()


def me(client, key):
    r = client.get("/api/me", headers={"x-student-key": key})
    assert r.status_code == 200, r.text
    return r.json()


def test_loop_from_class_to_plan_to_progress(client):
    room, out = make_class(client)
    code, lesson = room["code"], out["lesson"]
    total = sum(len(s["mcqs"]) for s in lesson["scenes"])
    answer_all(client, code, lesson, "Aman", AMAN, right=False)
    answer_all(client, code, lesson, "Sara", SARA, right=True, lost_scene=1)

    plan = me(client, AMAN)
    assert plan["name"] == "Aman" and plan["due_total"] == total
    assert {c["reason"] for c in plan["due"]} == {"missed"}
    assert plan["lessons"][0]["first_right"] == 0
    # The picture from class travels with the question and the topic.
    assert plan["due"][0]["visual"] == lesson["scenes"][plan["due"][0]["scene"]]["visual"]
    assert all(c["visual"]["type"] for c in plan["concepts"])
    # Sara got everything right, so only the scene she was lost on is due today.
    assert {(c["scene"], c["reason"]) for c in me(client, SARA)["due"]} == {(1, "lost")}

    card = plan["due"][0]
    body = {"student": "Aman", "lesson_id": card["lesson_id"], "scene": card["scene"], "question": card["question"],
            "choice": card["mcq"]["answer_index"]}
    r = client.post(f"/api/classrooms/{code}/review", json=body, headers={"x-student-key": AMAN}).json()
    assert r == {"correct": True, "back_in_days": 1}
    after = me(client, AMAN)
    assert after["due_total"] == total - 1 and after["next_due"]
    assert after["lessons"][0]["first_right"] == 0 and after["lessons"][0]["now_right"] == 1

    view = client.post("/api/overview", json={"classes": [{"code": code, "token": room["teacher_token"]}]}).json()
    assert [(s["name"], s["status"]) for s in view["students"]] == [("Aman", "help"), ("Sara", "ok")]
    assert view["students"][0]["revised"] == 1 and view["students"][0]["now_right"] == 1
    revised = next(t for t in view["topics"] if t["revised"])
    assert (revised["before"], revised["after"]) == (0, 1) and revised["visual"]["type"]


def test_same_topic_lines_up_across_classes(client):
    a, out = make_class(client, "Biology 9A")
    b, _ = make_class(client, "Biology 9B")
    for i, room in enumerate((a, b)):
        for j in range(2):
            answer_all(client, room["code"], out["lesson"], f"S{j}", "CD"[i] * 19 + "EF"[j], right=False)
    keys = [{"code": r["code"], "token": r["teacher_token"]} for r in (a, b)]
    view = client.post("/api/overview", json={"classes": keys}).json()
    assert view["classes"] == 2 and len(view["lessons"]) == 2 and len(view["students"]) == 4
    assert {c["title"] for c in view["topics"][0]["classes"]} == {"Biology 9A", "Biology 9B"}


def test_overview_opens_only_classes_with_the_right_key(client):
    a, _ = make_class(client, "Mine")
    b, _ = make_class(client, "Not mine")
    keys = [{"code": a["code"], "token": a["teacher_token"]}, {"code": b["code"], "token": a["teacher_token"]}]
    assert client.post("/api/overview", json={"classes": keys}).json()["classes"] == 1
    assert client.post("/api/overview", json={"classes": keys[1:]}).status_code == 403


def test_a_new_lesson_keeps_the_old_one_for_revision(client):
    room, out = make_class(client)
    code, lesson = room["code"], out["lesson"]
    answer_all(client, code, lesson, "Aman", AMAN, right=False)
    second = client.post(f"/api/classrooms/{code}/lesson", data={"topic": "Gravity"},
                         headers={"x-teacher-token": room["teacher_token"]}).json()
    assert second["lesson_id"] != out["lesson_id"]
    assert client.get(f"/api/classrooms/{code}/lesson").json()["lesson_id"] == second["lesson_id"]
    # The new lesson starts clean, and the same student can answer it even though the question numbers repeat.
    report = client.get(f"/api/classrooms/{code}/report", headers={"x-teacher-token": room["teacher_token"]}).json()
    assert report["students"] == []
    answer_all(client, code, second["lesson"], "Aman", AMAN, right=True)
    assert [x["first_right"] > 0 for x in me(client, AMAN)["lessons"]] == [False, True]


def test_two_students_with_one_name_stay_apart(client):
    room, out = make_class(client)
    answer_all(client, room["code"], out["lesson"], "Aman", AMAN, right=False)
    answer_all(client, room["code"], out["lesson"], "Aman", SARA, right=True)
    view = client.post("/api/overview", json={"classes": [{"code": room["code"], "token": room["teacher_token"]}]})
    assert len(view.json()["students"]) == 2


def test_keys_are_checked_hashed_and_review_is_marked_by_the_server(client):
    room, out = make_class(client)
    other, _ = make_class(client, "Other")
    assert client.get("/api/me", headers={"x-student-key": "short"}).status_code == 400
    assert client.get("/api/me").status_code == 400
    body = {"lesson_id": out["lesson_id"], "scene": 0, "question": 0, "choice": 0, "correct": True}
    head = {"x-student-key": AMAN}
    wrong = (out["lesson"]["scenes"][0]["mcqs"][0]["answer_index"] + 1) % 4
    r = client.post(f"/api/classrooms/{room['code']}/review", json={**body, "choice": wrong}, headers=head)
    assert r.json() == {"correct": False, "back_in_days": 0}
    assert client.post(f"/api/classrooms/{other['code']}/review", json=body, headers=head).status_code == 404
    with engine.connect() as conn:
        stored = conn.execute(text("SELECT student_id FROM reviews")).scalar_one()
    assert stored != AMAN and len(stored) == 64


def test_forget_me_removes_the_student_but_keeps_class_totals(client):
    room, out = make_class(client)
    answer_all(client, room["code"], out["lesson"], "Aman", AMAN, right=False)
    assert client.post("/api/me/forget", headers={"x-student-key": AMAN}).status_code == 200
    assert me(client, AMAN) == {"name": "", "due": [], "due_total": 0, "next_due": None, "concepts": [], "lessons": [], "marks": []}
    report = client.get(f"/api/classrooms/{room['code']}/report",
                        headers={"x-teacher-token": room["teacher_token"]}).json()
    assert report["students"][0]["name"] == "Former student" and report["students"][0]["answered"] > 0


def test_migration_goes_down_and_up_again(client):
    import os
    from alembic import command
    from alembic.config import Config
    make_class(client)
    here = os.path.dirname(__file__)
    cfg = Config(os.path.join(here, "..", "alembic.ini"))
    cfg.set_main_option("script_location", os.path.join(here, "..", "alembic"))
    engine.dispose()
    command.downgrade(cfg, "0002")
    with engine.begin() as conn:
        conn.execute(text("INSERT INTO answers (classroom_id, student, scene, question, choice, correct, created_at) "
                          "SELECT id, 'Aman', 0, 0, 1, true, now() FROM classrooms "
                          "UNION ALL SELECT id, 'Aman', 0, 1, 1, true, now() - interval '9 days' FROM classrooms"))
    command.upgrade(cfg, "head")
    with engine.connect() as conn:
        rows = conn.execute(text("SELECT student_id, lesson_id IS NOT NULL FROM answers ORDER BY question")).all()
    assert rows[0][0].endswith(":aman") and [r[1] for r in rows] == [True, False]


def test_coach_explains_a_wrong_choice_once_per_option(client, monkeypatch):
    from app import ai
    from app.schemas import Coach
    room, out = make_class(client)
    q = out["lesson"]["scenes"][0]["mcqs"][0]
    wrong = (q["answer_index"] + 1) % 4
    body = {"lesson_id": out["lesson_id"], "scene": 0, "question": 0, "choice": wrong}
    url = f"/api/classrooms/{room['code']}/coach"
    assert client.post(url, json={**body, "choice": q["answer_index"]}).status_code == 422
    calls = []
    monkeypatch.setattr(ai, "coach", lambda *a: calls.append(a) or (Coach(mixup="Close.", question=q), "fake"))
    assert [client.post(url, json=body).json()["mixup"] for _ in range(3)] == ["Close."] * 3
    assert len(calls) == 1 and calls[0][-1] == wrong


def test_coach_in_demo_mode_gives_the_answer_without_a_made_up_question(client):
    room, out = make_class(client)
    q = out["lesson"]["scenes"][0]["mcqs"][0]
    r = client.post(f"/api/classrooms/{room['code']}/coach", json={
        "lesson_id": out["lesson_id"], "scene": 0, "question": 0, "choice": (q["answer_index"] + 1) % 4}).json()
    assert r["engine"] == "demo" and r["question"] is None and q["options"][q["answer_index"]] in r["mixup"]


def test_coach_retries_until_the_ai_returns_a_valid_question(monkeypatch):
    from app import ai
    from app.schemas import MCQ
    mcq = MCQ(question="Q?", options=["a", "b", "c", "d"], answer_index=0, why="Because.")
    replies = [{"mixup": "x", "question": {"question": "bad", "options": ["one"], "answer_index": 0}},
               {"mixup": "You mixed up a and b.", "question": mcq.model_dump()}]
    monkeypatch.setattr(ai, "get_settings", lambda: type("S", (), {"ai_enabled": True}))
    monkeypatch.setattr(ai, "_json_call", lambda *a: (replies.pop(0), "fake"))
    out, _ = ai.coach("T", "S", "", mcq, 1)
    assert out.mixup.startswith("You mixed") and not replies


def test_a_slow_model_is_replaced_once_then_the_wait_ends():
    import httpx
    from app import ai
    tried = []

    def slow_first(model):
        tried.append(model)
        if model == "a":
            raise httpx.ReadTimeout("slow")
        return "ok"

    assert ai._call(["a", "b", "c"], slow_first) == ("ok", "b")

    def always_slow(model):
        tried.append(model)
        raise httpx.ReadTimeout("slow")

    tried.clear()
    with pytest.raises(ai.AIError, match="too long"):
        ai._call(["a", "b", "c"], always_slow)
    assert tried == ["a", "b"]
