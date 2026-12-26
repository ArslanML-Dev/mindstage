"""Accounts: sign-up, sessions and cookies, who can open what, and moving guest work into an account."""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from starlette.websockets import WebSocketDisconnect

from app.accounts import COOKIE
from app.db import AccessToken, Answer, Classroom, SessionLocal, User, UserSession, now
from app.main import app
from tests.conftest import NOTES

KEY = "ABCDEFGHJKLMNPQRSTUV"
PASSWORD = "red velvet seats"


def browser():
    return TestClient(app, base_url="https://testserver")


def sign_up(email="asha@school.in", name="Asha", role="teacher"):
    """A new browser with a new account. Returns it, its Bearer header and the sign-up answer."""
    b = browser()
    r = b.post("/api/auth/signup", json={"name": name, "email": email, "password": PASSWORD, "role": role})
    assert r.status_code == 201, r.text
    return b, {"authorization": f"Bearer {r.json()['access_token']}"}, r.json()


def owned_class(b, auth):
    room = b.post("/api/classrooms", json={"title": "9A"}, headers=auth).json()
    lesson = b.post(f"/api/classrooms/{room['code']}/lesson", data={"notes": NOTES}, headers=auth)
    assert lesson.status_code == 200
    return room["code"], lesson.json()


def answer(client, code, query, choice=0, scene=0, **extra):
    with client.websocket_connect(f"/ws/{code}?role=student&{query}") as s:
        s.receive_json()
        s.send_json({"type": "answer", "scene": scene, "question": 0, "choice": choice, **extra})
        return s.receive_json()


def test_cookie_is_locked_down_and_nothing_is_stored_in_the_clear():
    b = browser()
    r = b.post("/api/auth/signup", json={"name": "Asha", "email": " Asha@School.in ", "password": PASSWORD, "role": "teacher"})
    cookie = r.headers["set-cookie"].lower()
    assert cookie.startswith("__host-") and all(p in cookie for p in ("httponly", "secure", "samesite=strict", "path=/"))
    assert r.headers["cache-control"] == "no-store" and r.json()["account"]["email"] == "asha@school.in"
    with SessionLocal() as db:
        user, session, access = db.scalar(select(User)), db.scalar(select(UserSession)), db.scalar(select(AccessToken))
    assert PASSWORD not in user.password_hash and user.password_hash.startswith("$argon2id$")
    assert session.token_hash != b.cookies[COOKIE] and access.token_hash != r.json()["access_token"]
    assert user.recovery_hash != r.json()["recovery_code"]


def test_sign_up_rules(client):
    sign_up()
    body = {"name": "B", "email": "asha@school.in", "password": PASSWORD, "role": "student"}
    assert client.post("/api/auth/signup", json=body).status_code == 409
    for bad in ({"email": "nope"}, {"password": "short"}, {"password": "password123"}, {"role": "admin"}):
        assert client.post("/api/auth/signup", json={**body, "email": "b@school.in", **bad}).status_code == 422
    assert client.post("/api/auth/signup", json={**body, "email": "b@school.in", "website": "x"}).status_code == 400


def test_login_says_the_same_for_a_wrong_password_and_an_unknown_email(client):
    sign_up()
    wrong = client.post("/api/auth/login", json={"email": "asha@school.in", "password": "not it at all"})
    nobody = client.post("/api/auth/login", json={"email": "who@school.in", "password": PASSWORD})
    assert wrong.status_code == nobody.status_code == 401 and wrong.json() == nobody.json()
    assert client.post("/api/auth/login", json={"email": "ASHA@school.in", "password": PASSWORD}).status_code == 200


def test_guessing_a_password_is_cut_off(client):
    sign_up()
    codes = [client.post("/api/auth/login", json={"email": "asha@school.in", "password": f"guess {i}"}).status_code
             for i in range(11)]
    assert codes == [401] * 10 + [429]


def test_other_sites_cannot_use_the_session():
    b, _, _ = sign_up()
    assert b.post("/api/auth/refresh", headers={"sec-fetch-site": "same-origin"}).status_code == 200
    assert b.post("/api/auth/refresh", headers={"sec-fetch-site": "cross-site"}).status_code == 403


def test_sign_out_kills_the_access_token_at_once():
    b, auth, _ = sign_up()
    assert b.get("/api/account/classes", headers=auth).status_code == 200
    b.post("/api/auth/logout")
    assert b.get("/api/account/classes", headers=auth).status_code == 401
    assert b.post("/api/auth/refresh").status_code == 401


def test_expired_tokens_are_refused_not_treated_as_a_guest():
    b, auth, _ = sign_up()
    with SessionLocal() as db:
        db.scalar(select(AccessToken)).expires_at = now()
        db.commit()
    assert b.get("/api/me", headers={**auth, "x-student-key": KEY}).status_code == 401
    assert b.post("/api/auth/refresh").status_code == 200  # the cookie still gets a new one


def test_changing_the_password_signs_out_other_browsers():
    b, _, _ = sign_up()
    other = browser()
    other.post("/api/auth/login", json={"email": "asha@school.in", "password": PASSWORD})
    assert b.post("/api/auth/password", json={"password": "wrong one", "new_password": "a new long one"}).status_code == 403
    assert b.post("/api/auth/password", json={"password": PASSWORD, "new_password": "a new long one"}).status_code == 200
    assert other.post("/api/auth/refresh").status_code == 401 and b.post("/api/auth/refresh").status_code == 200


def test_recovery_code_works_once(client):
    b, _, out = sign_up()
    code = out["recovery_code"]
    typed = "-".join([code[:5], code[5:10], code[10:15], code[15:]]).lower()
    body = {"email": "asha@school.in", "recovery_code": typed, "new_password": "a new long one"}
    assert client.post("/api/auth/reset", json={**body, "recovery_code": "A" * 20}).status_code == 401
    done = client.post("/api/auth/reset", json=body)
    assert done.status_code == 200 and done.json()["recovery_code"] != code
    assert b.post("/api/auth/refresh").status_code == 401  # whoever was signed in is out
    assert client.post("/api/auth/reset", json=body).status_code == 401


def test_a_class_opens_only_for_its_owner():
    b, auth, _ = sign_up()
    code, _ = owned_class(b, auth)
    other, other_auth, _ = sign_up("ravi@school.in", "Ravi")
    token = other_auth["authorization"].removeprefix("Bearer ")
    for headers in (other_auth, {}, {"x-teacher-token": ""}):
        assert other.get(f"/api/classrooms/{code}/report", headers=headers).status_code == 403
        assert other.post(f"/api/classrooms/{code}/lesson", data={"notes": NOTES}, headers=headers).status_code == 403
        assert other.post(f"/api/classrooms/{code}/insights", headers=headers).status_code == 403
        assert other.post(f"/api/classrooms/{code}/cue", json={"scene": 0}, headers=headers).status_code == 403
    assert other.post(f"/api/account/classes/{code}/delete", headers=other_auth).status_code == 404
    assert other.post("/api/overview", json={}, headers=other_auth).json()["classes"] == 0
    with pytest.raises(WebSocketDisconnect) as e, other.websocket_connect(f"/ws/{code}?role=teacher&access_token={token}") as s:
        s.receive_json()
    assert e.value.code == 4403
    assert b.get(f"/api/classrooms/{code}/report", headers=auth).status_code == 200
    assert b.post("/api/overview", json={}, headers=auth).json()["classes"] == 1
    mine = auth["authorization"].removeprefix("Bearer ")
    with b.websocket_connect(f"/ws/{code}?role=teacher&access_token={mine}") as s:
        assert s.receive_json()["type"] == "scene"


def test_signed_in_student_keeps_progress_and_cannot_pose_as_someone_else():
    t, t_auth, _ = sign_up()
    code, _ = owned_class(t, t_auth)
    s, s_auth, _ = sign_up("aman@school.in", "Aman", "student")
    token = s_auth["authorization"].removeprefix("Bearer ")
    answer(s, code, f"name=Sara&access_token={token}")
    report = t.get(f"/api/classrooms/{code}/report", headers=t_auth).json()
    assert [x["name"] for x in report["students"]] == ["Aman"]
    assert len(s.get("/api/me", headers=s_auth).json()["lessons"]) == 1
    assert t.get("/api/me", headers=t_auth).json()["lessons"] == []


def test_guest_class_moves_into_the_account_and_its_old_key_stops_working(client, classroom):
    code, key = classroom["code"], classroom["teacher_token"]
    b, auth, _ = sign_up()
    wrong = b.post("/api/account/claim", json={"classes": [{"code": code, "token": "nope"}]}, headers=auth)
    assert wrong.json()["classes"] == 0
    assert b.post("/api/account/claim", json={"classes": [{"code": code, "token": key}]}, headers=auth).json()["classes"] == 1
    assert client.get(f"/api/classrooms/{code}/report", headers={"x-teacher-token": key}).status_code == 403
    assert b.get(f"/api/classrooms/{code}/report", headers=auth).status_code == 200
    assert [c["code"] for c in b.get("/api/account/classes", headers=auth).json()] == [code]


def test_guest_progress_moves_into_the_account_and_the_first_answer_wins(client):
    t, t_auth, _ = sign_up()
    code, _ = owned_class(t, t_auth)
    first = answer(client, code, f"name=Aman&key={KEY}", choice=2)
    answer(client, code, f"name=Aman&key={KEY}", scene=1)
    s, s_auth, _ = sign_up("aman@school.in", "Aman K", "student")
    token = s_auth["authorization"].removeprefix("Bearer ")
    answer(s, code, f"access_token={token}", choice=0)  # the same question, answered again after signing in
    assert s.post("/api/account/claim", json={"student_key": KEY}, headers=s_auth).json()["answers"] == 2
    with SessionLocal() as db:
        rows = db.execute(select(Answer.scene, Answer.choice, Answer.student).order_by(Answer.scene)).all()
    assert [tuple(r) for r in rows] == [(0, first["choice"], "Aman K"), (1, 0, "Aman K")]
    assert client.get("/api/me", headers={"x-student-key": KEY}).json()["lessons"] == []  # the old code opens nothing


def test_deleting_an_account_removes_its_classes_and_its_name(client):
    t, t_auth, _ = sign_up()
    code, _ = owned_class(t, t_auth)
    s, s_auth, _ = sign_up("aman@school.in", "Aman", "student")
    own, _ = owned_class(s, s_auth)
    answer(s, code, f"access_token={s_auth['authorization'].removeprefix('Bearer ')}")
    assert s.post("/api/auth/delete", json={"password": "wrong one"}).status_code == 403
    assert s.post("/api/auth/delete", json={"password": PASSWORD}).status_code == 200
    assert client.get(f"/api/classrooms/{own}").status_code == 404
    report = t.get(f"/api/classrooms/{code}/report", headers=t_auth).json()
    assert [x["name"] for x in report["students"]] == ["Former student"]
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(User)) == 1
        assert db.scalar(select(func.count()).select_from(Classroom)) == 1


def test_a_late_answer_does_not_land_on_the_next_lesson():
    t, auth, _ = sign_up()
    code, old = owned_class(t, auth)
    new = t.post(f"/api/classrooms/{code}/lesson", data={"topic": "Gravity"}, headers=auth).json()
    with t.websocket_connect(f"/ws/{code}?role=student&name=Aman&key={KEY}") as s:
        s.receive_json()
        s.send_json({"type": "answer", "scene": 0, "question": 0, "choice": 1, "lesson_id": old["lesson_id"]})
        s.send_json({"type": "answer", "scene": 0, "question": 0, "choice": 2, "lesson_id": new["lesson_id"]})
        assert s.receive_json()["choice"] == 2
