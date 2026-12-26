import base64

import pytest

from app import ai
from tests.conftest import NOTES


def mark(i: int = 1, **over) -> dict:
    return {"id": f"mark{i}", "t": "pen", "c": "rani", "w": 2, "p": [10, 10, 200, 300], **over}


@pytest.fixture
def room(client, classroom):
    code, head = classroom["code"], {"x-teacher-token": classroom["teacher_token"]}
    lesson = client.post(f"/api/classrooms/{code}/lesson", data={"notes": NOTES}, headers=head).json()
    return f"/api/classrooms/{code}", head, lesson["lesson_id"], code


def test_ink_is_saved_shared_and_undone(client, room):
    url, head, lesson, code = room
    ink = lambda **b: client.post(f"{url}/ink", json={"lesson_id": lesson, "page": "s0", **b}, headers=head)  # noqa: E731
    with client.websocket_connect(f"/ws/{code}?role=student&name=Aman") as student:
        assert student.receive_json()["type"] == "scene"
        assert ink(add=[mark(1), mark(2)], by="board").json() == {"strokes": 2}
        got = student.receive_json()
        assert got["type"] == "ink" and [s["id"] for s in got["add"]] == ["mark1", "mark2"] and got["by"] == "board"
    assert ink(add=[mark(2)]).json() == {"strokes": 2}  # a retry doesn't draw twice
    assert ink(remove=["mark1"]).json() == {"strokes": 1}
    out = client.get(f"{url}/ink").json()
    assert out["pages"] == {"s0": [mark(2)]} and out["page"] == ""


def test_only_the_teacher_draws_on_the_board_and_bad_ink_is_refused(client, room):
    url, head, lesson, _ = room
    body = {"lesson_id": lesson, "page": "s0", "add": [mark()]}
    assert client.post(f"{url}/ink", json=body).status_code == 403
    assert client.post(f"{url}/draw-task", json={"prompt": "Draw a leaf"}).status_code == 403
    for bad in ({"page": "zz"}, {"add": [mark(p=[1, 2, 3])]}, {"add": [mark(p=[1, 5000])]}, {"add": [mark(t="text")]}):
        assert client.post(f"{url}/ink", json={**body, **bad}, headers=head).status_code == 422
    full = [mark(i, p=[1, 1] * 600) for i in range(10, 70)]
    assert client.post(f"{url}/ink", json={**body, "add": full}, headers=head).status_code == 422
    assert client.post(f"{url}/ink", json={**body, "lesson_id": lesson + 1}, headers=head).status_code == 409


def test_blank_page_is_shown_to_the_class_until_the_teacher_moves_on(client, classroom, room):
    url, _, _, code = room
    with client.websocket_connect(f"/ws/{code}?role=teacher&token={classroom['teacher_token']}") as teacher:
        teacher.receive_json(), teacher.receive_json()
        teacher.send_json({"type": "page", "page": "s4"})  # not a blank page: ignored
        teacher.send_json({"type": "page", "page": "w1"})
        assert teacher.receive_json() == {"type": "page", "page": "w1"}
        assert client.get(f"{url}/ink").json()["page"] == "w1"
        teacher.send_json({"type": "goto", "index": 1})
        assert teacher.receive_json() == {"type": "scene", "index": 1}
    assert client.get(f"{url}/ink").json()["page"] == ""


def test_everyone_draws(client, classroom, room):
    url, head, _, code = room
    assert client.get(f"{url}/draw-task").json() is None
    task = client.post(f"{url}/draw-task", json={"prompt": "Draw a leaf", "scene": 0}, headers=head).json()
    aman, zoya = {"x-student-key": "A" * 20}, {"x-student-key": "B" * 20}
    save = lambda who, name, i: client.post(  # noqa: E731
        f"{url}/draw-task/{task['id']}/sketch", json={"student": name, "strokes": [mark(i)]}, headers=who)
    with client.websocket_connect(f"/ws/{code}?role=teacher&token={classroom['teacher_token']}") as teacher:
        teacher.receive_json(), teacher.receive_json()
        first = save(aman, "Aman", 1).json()["id"]
        live = teacher.receive_json()
        assert live["type"] == "sketch" and live["sketch"]["student"] == "Aman"
    assert save(aman, "Aman", 2).json()["id"] == first  # the same sheet, not a second one
    save(zoya, "Zoya", 3)

    everyone = client.get(f"{url}/draw-task", headers=head).json()
    assert [s["student"] for s in everyone["sketches"]] == ["Aman", "Zoya"]
    mine = client.get(f"{url}/draw-task", headers=zoya).json()  # a student never gets another student's sheet
    assert [s["student"] for s in mine["sketches"]] == ["Zoya"]

    shown = client.post(f"{url}/draw-task/{task['id']}", json={"show": first, "open": False}, headers=head).json()
    assert shown["shown"] == [mark(2)] and not shown["open"] and "Aman" not in str(shown)
    assert save(aman, "Aman", 4).status_code == 409
    client.post("/api/me/forget", headers=aman)
    assert [s["student"] for s in client.get(f"{url}/draw-task", headers=head).json()["sketches"]] == ["Zoya"]


def test_drawing_check(client, room, monkeypatch):
    url = room[0]
    jpeg = base64.b64encode(b"\xff\xd8\xff" + b"0" * 200).decode()
    out = client.post(f"{url}/sketch-check", json={"scene": 0, "image": jpeg}).json()
    assert out["engine"] == "demo" and "Sunlight" in out["next"]
    assert client.post(f"{url}/sketch-check", json={"scene": 0, "image": "A" * 200}).status_code == 422
    assert client.post(f"{url}/sketch-check", json={"scene": 9, "image": jpeg}).status_code == 422


def test_drawing_check_retries_a_bad_reply(monkeypatch):
    replies = iter([{"got": []}, {"got": ["The leaf"], "missing": ["Oxygen leaving"], "next": "Add an arrow out."}])
    monkeypatch.setattr(ai, "get_settings", lambda: type("S", (), {"ai_enabled": True})())
    monkeypatch.setattr(ai, "_json_call", lambda *a: (next(replies), "test-model"))
    scene = ai.Lesson.model_validate(ai.DEMO_LESSON).scenes[0]
    check, engine = ai.check_sketch(scene, "", b"\xff\xd8\xff")
    assert engine == "test-model" and check.missing == ["Oxygen leaving"]
