"""GenAI features in demo mode: explain-another-way, after-class insights, and live 'I'm lost' signals."""
from tests.conftest import NOTES


def _lesson(client, classroom):
    code, token = classroom["code"], classroom["teacher_token"]
    r = client.post(f"/api/classrooms/{code}/lesson", data={"notes": NOTES}, headers={"x-teacher-token": token})
    assert r.status_code == 200, r.text
    return code, token


def test_explain_scene_in_three_styles(client, classroom):
    code, _ = _lesson(client, classroom)
    for style in ("simpler", "example", "exam"):
        r = client.post(f"/api/classrooms/{code}/explain", json={"scene": 1, "style": style})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["style"] == style and body["engine"] == "demo" and len(body["text"]) > 20
    assert "\n- " in client.post(f"/api/classrooms/{code}/explain", json={"scene": 0, "style": "exam"}).json()["text"]


def test_explain_rejects_bad_scene_and_style(client, classroom):
    code, _ = _lesson(client, classroom)
    assert client.post(f"/api/classrooms/{code}/explain", json={"scene": 5, "style": "simpler"}).status_code == 422
    assert client.post(f"/api/classrooms/{code}/explain", json={"scene": 0, "style": "poem"}).status_code == 422


def test_explain_before_lesson_is_404(client, classroom):
    r = client.post(f"/api/classrooms/{classroom['code']}/explain", json={"scene": 0})
    assert r.status_code == 404


def test_insights_need_teacher_and_use_class_activity(client, classroom):
    code, token = _lesson(client, classroom)
    assert client.post(f"/api/classrooms/{code}/insights").status_code == 403

    with client.websocket_connect(f"/ws/{code}?role=student&name=Aman") as s1, \
            client.websocket_connect(f"/ws/{code}?role=student&name=Riya") as s2:
        s1.receive_json(), s2.receive_json()
        s1.send_json({"type": "answer", "scene": 0, "question": 0, "choice": 1})  # correct
        assert s1.receive_json()["correct"] is True
        s2.send_json({"type": "answer", "scene": 0, "question": 0, "choice": 3})  # wrong
        assert s2.receive_json()["correct"] is False
        s2.send_json({"type": "lost", "scene": 2})
        s2.send_json({"type": "answer", "scene": 0, "question": 1, "choice": 2})  # round-trip so 'lost' is processed
        s2.receive_json()
    client.post(f"/api/classrooms/{code}/ask", json={"student": "Riya", "question": "What limits the rate?"})

    r = client.post(f"/api/classrooms/{code}/insights", headers={"x-teacher-token": token})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["engine"] == "demo" and body["answers"] == 3 and body["students"] == 2
    assert round(body["accuracy"], 2) == 0.67
    ins = body["insights"]
    assert ins["headline"] and ins["next_class"]
    assert any("lost" in s["evidence"] for s in ins["struggled"])
    assert ins["doubt_themes"][0]["theme"] == "What limits the rate?"

    report = client.get(f"/api/classrooms/{code}/report", headers={"x-teacher-token": token}).json()
    assert report["lost"] == {"2": 1}
    assert report["questions"][0]["counts"] == [0, 1, 0, 1]


def test_insights_with_no_activity_say_so(client, classroom):
    code, token = _lesson(client, classroom)
    body = client.post(f"/api/classrooms/{code}/insights", headers={"x-teacher-token": token}).json()
    assert body["accuracy"] is None and "Not enough" in body["insights"]["headline"]


def test_lost_signal_reaches_teacher_and_bad_messages_keep_socket_open(client, classroom):
    code, token = _lesson(client, classroom)
    with client.websocket_connect(f"/ws/{code}?role=teacher&token={token}") as teacher, \
            client.websocket_connect(f"/ws/{code}?role=student&name=Aman") as student:
        teacher.receive_json(), teacher.receive_json(), teacher.receive_json(), student.receive_json()
        student.send_text("not json")
        student.send_json({"type": "answer", "scene": "x"})
        student.send_json({"type": "answer", "scene": -1, "question": 0, "choice": 0})
        # Each 'lost' is followed by an answer round-trip, so the student's message is processed before the
        # teacher reads (the test client runs each socket on its own event loop).
        student.send_json({"type": "lost", "scene": 1})
        student.send_json({"type": "answer", "scene": 0, "question": 0, "choice": 0})
        student.receive_json()
        assert teacher.receive_json() == {"type": "lost", "scene": 1, "count": 1}
        assert teacher.receive_json()["type"] == "stats"
        student.send_json({"type": "lost", "scene": 1, "on": False})
        student.send_json({"type": "answer", "scene": 0, "question": 1, "choice": 0})
        student.receive_json()
        assert teacher.receive_json() == {"type": "lost", "scene": 1, "count": 0}


def test_new_lesson_is_pushed_to_waiting_students(client, classroom):
    code, token = classroom["code"], classroom["teacher_token"]
    with client.websocket_connect(f"/ws/{code}?role=student&name=Aman") as student:
        assert student.receive_json() == {"type": "scene", "index": 0}
        client.post(f"/api/classrooms/{code}/lesson", data={"notes": NOTES}, headers={"x-teacher-token": token})
        assert student.receive_json() == {"type": "lesson"}
        assert student.receive_json() == {"type": "scene", "index": 0}
