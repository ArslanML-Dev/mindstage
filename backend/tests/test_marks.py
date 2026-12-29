"""What a teacher sees of each student's work, the suggested mark, and who can see a saved one."""
import pytest
from sqlalchemy import text

from app.db import engine
from app.marks import suggest, was_fixed
from tests.test_progress import AMAN, SARA, answer_all, at, make_class


def test_the_same_work_always_gets_the_same_suggestion():
    assert suggest(8, 0, 8, 8) == 10 and suggest(0, 0, 8, 8) == 0
    assert suggest(6, 0, 8, 8) == 7.5
    assert suggest(6, 2, 8, 8) == 9        # wrong at first, fixed later: half each
    assert suggest(4, 0, 4, 8) == 10       # joined late: only what they answered counts
    assert suggest(3, 0, 3, 8) is None and suggest(0, 0, 0, 0) is None  # too little to judge


def test_fixed_means_right_on_another_day():
    assert was_fixed([at(0, False), at(1, True)])
    assert not was_fixed([at(0, False), at(0.01, True)])  # minutes after seeing the answer
    assert not was_fixed([at(0, False), at(1, True), at(2, False)])
    assert not was_fixed([at(0, True), at(1, True)])      # already right


@pytest.fixture
def marked(client):
    room, out = make_class(client)
    code, lesson = room["code"], out["lesson"]
    answer_all(client, code, lesson, "Aman", AMAN, right=True)
    answer_all(client, code, lesson, "Sara", SARA, right=False, lost_scene=1)
    return code, {"x-teacher-token": room["teacher_token"]}, out["lesson_id"], lesson


def test_teacher_sees_activity_and_why(client, marked):
    code, head, lesson_id, lesson = marked
    url = f"/api/classrooms/{code}/marks"
    client.post(f"/api/classrooms/{code}/ask", json={"student": "Sara", "question": "Why is it green?"},
                headers={"x-student-key": SARA})
    page = client.get(url, headers=head).json()
    aman, sara = page["students"]
    assert (aman["name"], aman["right"], aman["suggested"], aman["mark"]) == ("Aman", page["questions"], 10, None)
    assert (sara["name"], sara["right"], sara["suggested"], sara["lost"], sara["asked"]) == ("Sara", 0, 0, 1, 1)
    work = client.get(f"{url}/{sara['ref']}?lesson_id={lesson_id}", headers=head).json()
    assert {a["result"] for a in work["answers"]} == {"wrong"} and work["answers"][0]["chosen"] != work["answers"][0]["answer"]
    assert work["asked"] == ["Why is it green?"] and work["lost"] == [lesson["scenes"][1]["title"]]
    # a wrong answer put right the next day counts a half
    q = lesson["scenes"][0]["mcqs"][0]
    client.post(f"/api/classrooms/{code}/review", headers={"x-student-key": SARA},
                json={"student": "Sara", "lesson_id": lesson_id, "scene": 0, "question": 0, "choice": q["answer_index"]})
    assert client.get(url, headers=head).json()["students"][1]["fixed"] == 0
    with engine.begin() as conn:
        conn.execute(text("UPDATE reviews SET created_at = created_at + interval '1 day'"))
    assert client.get(url, headers=head).json()["students"][1]["fixed"] == 1


def test_the_teacher_decides_and_only_that_student_sees_it(client, marked):
    code, head, lesson_id, _ = marked
    url = f"/api/classrooms/{code}/marks"
    sara = client.get(url, headers=head).json()["students"][1]
    me = lambda key: client.get("/api/me", headers={"x-student-key": key}).json()["marks"]  # noqa: E731
    assert me(SARA) == []  # a suggestion is never shown to a student
    save = lambda **m: client.post(url, headers=head, json={"lesson_id": lesson_id, "marks": [{"ref": sara["ref"], **m}]})  # noqa: E731
    for _ in range(2):
        assert save(mark=6.5, note="Explained it well\nout loud").json()["students"][1]["mark"] == 6.5
    mine = me(SARA)
    assert len(mine) == 1 and mine[0]["mark"] == 6.5 and mine[0]["note"] == "Explained it well out loud"
    assert me(AMAN) == []
    for bad in (11, -1, 6.3):
        assert save(mark=bad).status_code == 422
    save(mark=None)
    assert me(SARA) == []


def test_marks_are_closed_to_everyone_else(client, marked):
    code, head, lesson_id, _ = marked
    url = f"/api/classrooms/{code}/marks"
    ref = client.get(url, headers=head).json()["students"][0]["ref"]
    other, _ = make_class(client, "Biology 9B")
    body = {"lesson_id": lesson_id, "marks": [{"ref": ref, "mark": 10}]}
    for who in ({}, {"x-student-key": AMAN}, {"x-teacher-token": other["teacher_token"]}):
        assert client.get(url, headers=who).status_code == 403
        assert client.get(f"{url}/{ref}?lesson_id={lesson_id}", headers=who).status_code == 403
        assert client.post(url, json=body, headers=who).status_code == 403
    mine = {"x-teacher-token": other["teacher_token"]}  # another class's lesson through my own class
    assert client.get(f"/api/classrooms/{other['code']}/marks?lesson_id={lesson_id}", headers=mine).status_code == 404


def test_marks_follow_the_student_and_go_with_them(client, marked):
    code, head, lesson_id, _ = marked
    url = f"/api/classrooms/{code}/marks"
    refs = [s["ref"] for s in client.get(url, headers=head).json()["students"]]
    client.post(url, headers=head, json={"lesson_id": lesson_id, "marks": [{"ref": r, "mark": 7} for r in refs]})
    auth = client.post("/api/auth/signup", json={"name": "Aman K", "email": "aman@example.com", "password": "a long enough one", "role": "student"},
                       headers={"origin": "https://testserver"}).json()
    bearer = {"authorization": f"Bearer {auth['access_token']}"}
    assert client.post("/api/account/claim", json={"student_key": AMAN}, headers=bearer).status_code == 200
    assert client.get("/api/me", headers=bearer).json()["marks"][0]["mark"] == 7
    client.post("/api/me/forget", headers={"x-student-key": SARA})
    assert [s["name"] for s in client.get(url, headers=head).json()["students"]] == ["Aman K"]
