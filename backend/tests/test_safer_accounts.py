"""Argon2id and old passwords, tokens that change on use, the device list, sealed secrets, the audit log, uploads."""
import hashlib
import io
import zipfile
from datetime import timedelta

import pytest
from sqlalchemy import select, text, update
from sqlalchemy.exc import DBAPIError

from app import audit, security, vault
from app.accounts import COOKIE
from app.config import get_settings
from app.db import AuditLog, SessionLocal, User, UserSession, now
from app.notes import NotesError, extract_text
from tests.test_accounts import PASSWORD, browser, sign_up


def older(minutes=5):
    """Pretend the last refresh was a while ago."""
    with SessionLocal() as db:
        db.execute(update(UserSession).values(rotated_at=now() - timedelta(minutes=minutes)))
        db.commit()


def test_an_old_scrypt_password_still_opens_the_account_and_becomes_argon2id():
    sign_up()
    salt = b"0123456789abcdef"
    old = hashlib.scrypt(PASSWORD.encode(), salt=salt, n=2 ** 14, r=8, p=5, maxmem=64 * 1024 * 1024, dklen=32)
    with SessionLocal() as db:
        db.execute(update(User).values(password_hash=f"scrypt${2 ** 14}$8$5${salt.hex()}${old.hex()}"))
        db.commit()
    login = lambda pw: browser().post("/api/auth/login", json={"email": "asha@school.in", "password": pw}).status_code  # noqa: E731
    assert login("not it at all") == 401 and login(PASSWORD) == 200
    with SessionLocal() as db:
        assert db.scalar(select(User.password_hash)).startswith("$argon2id$v=19$m=19456,t=2,p=1$")
    assert login("not it at all") == 401 and login(PASSWORD) == 200


def test_the_cookie_changes_at_every_refresh_and_a_copy_ends_the_session():
    b, _, _ = sign_up()
    copied = b.cookies[COOKIE]
    fresh = b.post("/api/auth/refresh").json()
    assert b.cookies[COOKIE] != copied
    b.get("/api/account/classes", headers={"authorization": f"Bearer {fresh['access_token']}"})  # the answer arrived
    older()
    thief = browser()
    thief.cookies.set(COOKIE, copied, domain="testserver.local")
    assert thief.post("/api/auth/refresh").status_code == 401
    assert b.post("/api/auth/refresh").status_code == 401  # both are out; the owner signs in again


def test_two_tabs_and_a_lost_answer_do_not_sign_anyone_out():
    b, _, _ = sign_up()
    first, tab = b.cookies[COOKIE], browser()
    assert b.post("/api/auth/refresh").status_code == 200
    tab.cookies.set(COOKIE, first, domain="testserver.local")
    r = tab.post("/api/auth/refresh")  # the second tab sent the same cookie a moment later
    assert r.status_code == 200 and "set-cookie" not in r.headers
    older()
    r = tab.post("/api/auth/refresh")  # the answer with the new cookie never arrived
    assert r.status_code == 200 and "set-cookie" in r.headers


def test_devices_can_be_seen_and_signed_out_one_by_one():
    b, _, _ = sign_up()
    phone = browser()
    phone.post("/api/auth/login", json={"email": "asha@school.in", "password": PASSWORD}, headers={
        "user-agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36"})
    devices = b.post("/api/auth/devices").json()
    assert [(d["device"], d["here"]) for d in devices] == [("Chrome on Android", False), ("Unknown device", True)]
    other, _, _ = sign_up("ravi@school.in", "Ravi")
    other.post(f"/api/auth/devices/{devices[0]['id']}/sign-out")
    assert phone.post("/api/auth/refresh").status_code == 200  # someone else's list can't touch it
    b.post(f"/api/auth/devices/{devices[0]['id']}/sign-out")
    assert phone.post("/api/auth/refresh").status_code == 401
    events = [a["event"] for a in b.post("/api/auth/activity").json()]
    assert events[:3] == ["device_signed_out", "signed_in", "signed_up"]


def test_secrets_are_sealed_once_there_is_a_key(monkeypatch):
    assert vault.seal("ABC", "totp:1") == "ABC"
    monkeypatch.setattr(get_settings(), "field_key", "a long random key")
    sealed = vault.seal("ABC", "totp:1")
    assert "ABC" not in sealed and vault.unseal(sealed, "totp:1") == "ABC" and vault.unseal("ABC", "totp:1") == "ABC"
    with pytest.raises(Exception, match="isn't available"):
        vault.unseal(sealed, "totp:2")


def test_the_audit_log_shows_when_it_was_changed(monkeypatch):
    with SessionLocal() as db:  # start a new chain: earlier runs used other keys
        db.execute(text("ALTER TABLE audit_log DISABLE TRIGGER USER"))
        db.execute(text("TRUNCATE audit_log"))
        db.execute(text("ALTER TABLE audit_log ENABLE TRIGGER USER"))
        db.commit()
    sign_up()
    monkeypatch.setattr(get_settings(), "field_key", "a long random key")
    sign_up("ravi@school.in", "Ravi")
    with SessionLocal() as db:
        assert audit.first_broken(db) is None
        row = db.scalar(select(AuditLog).order_by(AuditLog.id.desc()).limit(1))
        for change in ("UPDATE audit_log SET event = 'x'", "DELETE FROM audit_log", "TRUNCATE audit_log"):
            with pytest.raises(DBAPIError, match="cannot be changed"):
                db.execute(text(change))
            db.rollback()
        db.execute(text("ALTER TABLE audit_log DISABLE TRIGGER USER"))
        db.execute(update(AuditLog).where(AuditLog.id == row.id).values(event="nothing"))
        assert audit.first_broken(db) == row.id
        db.rollback()


def test_a_file_must_be_what_its_name_says():
    for name in ("a.pdf", "a.docx", "a.png", "a.jpg", "a.webp"):
        with pytest.raises(NotesError, match="isn't really"):
            extract_text(name, b"MZ this is a program")
    with pytest.raises(NotesError, match="isn't really"):
        extract_text("a.txt", b"\x00\x01\x02")
    bomb = io.BytesIO()
    with zipfile.ZipFile(bomb, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("word/document.xml", b"0" * 61 * 1024 * 1024)
    with pytest.raises(NotesError, match="too big once"):
        extract_text("a.docx", bomb.getvalue())


def test_a_body_without_a_length_is_still_cut_off(client, monkeypatch):
    monkeypatch.setattr(security, "MAX_BODY", 1000)
    r = client.post("/api/classrooms", content=(b"x" * 400 for _ in range(5)), headers={"content-type": "application/json"})
    assert r.status_code == 413
