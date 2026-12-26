"""Two-step sign-in: off by default, only on after a working code, and no way around it."""
import time

from app import twostep
from app.db import SessionLocal, User
from tests.test_accounts import PASSWORD, browser, sign_up

EMAIL = "asha@school.in"


def turn_on(b):
    secret = b.post("/api/auth/two-step/start", json={"password": PASSWORD}).json()["secret"]
    step = int(time.time()) // 30
    r = b.post("/api/auth/two-step/confirm", json={"code": twostep.code_at(secret, step - 1)})
    assert r.status_code == 200 and r.json()["account"]["two_step"]
    return secret, r.json()["backup_codes"]


def log_in(code="", password=PASSWORD):
    return browser().post("/api/auth/login", json={"email": EMAIL, "password": password, "code": code})


def test_codes_match_the_standard():
    secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"  # RFC 6238 test key, SHA-1, last six digits
    assert [twostep.code_at(secret, t // 30) for t in (59, 1111111109, 20000000000)] == ["287082", "081804", "353130"]


def test_half_finished_setup_locks_nobody_out():
    b, _, _ = sign_up()
    assert b.post("/api/auth/two-step/start", json={"password": "wrong password"}).status_code == 403
    b.post("/api/auth/two-step/start", json={"password": PASSWORD})
    assert b.post("/api/auth/two-step/confirm", json={"code": "000"}).status_code == 422
    r = log_in()
    assert r.status_code == 200 and r.json()["account"]["two_step"] is False


def test_sign_in_needs_a_fresh_code():
    b, _, _ = sign_up()
    secret, _ = turn_on(b)
    assert log_in().status_code == 428 and log_in(password="wrong password").status_code == 401
    assert log_in("123").status_code == 401
    code = twostep.code_at(secret, int(time.time()) // 30)
    assert log_in(f"{code[:3]} {code[3:]}").status_code == 200
    assert log_in(code).status_code == 401  # each code works once


def test_backup_codes_work_once_and_are_stored_hashed():
    b, _, _ = sign_up()
    _, backups = turn_on(b)
    assert len(set(backups)) == twostep.BACKUPS
    with SessionLocal() as db:
        assert backups[0] not in str(db.query(User).one().backup_codes)
    assert log_in(backups[0].lower()).status_code == 200 and log_in(backups[0]).status_code == 401


def test_recovery_code_is_not_a_way_around_it():
    b, _, made = sign_up()
    _, backups = turn_on(b)
    body = {"email": EMAIL, "recovery_code": made["recovery_code"], "new_password": "another long one"}
    assert browser().post("/api/auth/reset", json=body).status_code == 428
    assert browser().post("/api/auth/reset", json={**body, "code": backups[0]}).status_code == 200


def test_turning_it_off_needs_password_and_code():
    b, _, _ = sign_up()
    _, backups = turn_on(b)
    assert b.post("/api/auth/two-step/start", json={"password": PASSWORD}).status_code == 409
    assert b.post("/api/auth/two-step/off", json={"password": PASSWORD, "code": ""}).status_code == 428
    assert b.post("/api/auth/two-step/off", json={"password": "wrong password", "code": backups[0]}).status_code == 403
    assert b.post("/api/auth/two-step/off", json={"password": PASSWORD, "code": backups[0]}).json()["two_step"] is False
    assert log_in().status_code == 200
