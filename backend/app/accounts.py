"""Accounts: sign up, sign in, sessions, and moving guest classes and progress into an account.

Two tokens, because the site (Vercel) and this API (Render) are on different domains:
- The session token lives 30 days, changes every time it is used to refresh, and sits in an HttpOnly cookie that page scripts can't read. The site forwards
  /api/auth/* to this API, so the browser treats the cookie as the site's own (Safari blocks it otherwise).
- The access token lives 15 minutes in the page's memory and is sent as a Bearer header on every other call and
  on the live socket. Those calls carry no cookie, so another site can't make them on someone's behalf.
Only SHA-256 hashes of both are stored, and signing out deletes them.
"""
import hashlib
import re
import secrets
from datetime import timedelta
from threading import Semaphore
from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Query, Request, Response
from cryptography.exceptions import InvalidKey
from cryptography.hazmat.primitives.kdf.argon2 import Argon2id
from sqlalchemy import String, and_, cast, delete, func, literal, or_, select, true, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, aliased

from . import audit, ratelimit, twostep, vault
from .db import AccessToken, Answer, AuditLog, Classroom, Doubt, Lesson, LostSignal, Mark, Review, Sketch, User, UserSession, get_db, now
from .schemas import (AccountOut, ActivityOut, BackupCodes, ClaimIn, ClaimOut, CodeIn, DeviceOut, LoginIn, MyClass, NameIn, PasswordChangeIn, PasswordIn,
                      ResetIn, SignedIn, SignUpIn, TwoStepOffIn, TwoStepStart)
from .security import CODE_LETTERS, clean_name, device_name, hash_token, is_student_key, request_ip, student_id_for, token_matches

COOKIE = "__Host-mindstage"  # the prefix makes browsers insist on Secure, Path=/ and no other domain
SESSION_DAYS = 30
ACCESS_MINUTES = 15
_EMAIL = re.compile(r"^[^@\s<>]+@[^@\s<>.]+(\.[^@\s<>.]+)+\Z")
_COMMON = {"password", "password1", "password123", "12345678", "123456789", "1234567890", "qwerty123", "qwertyuiop",
           "11111111", "00000000", "iloveyou", "abcd1234", "admin123", "mindstage"}

# Argon2id with the OWASP password storage guide's settings: 19 MB, two passes, on a 512 MB server.
_ARGON = {"length": 32, "iterations": 2, "lanes": 1, "memory_cost": 19_456}
_hashing = Semaphore(2)  # a rush of sign-ins must not starve the live classes of memory and CPU


# ---------- passwords ----------

def hash_password(password: str) -> str:
    """The settings are stored with the hash, so they can be raised later without breaking old passwords."""
    with _hashing:
        return Argon2id(salt=secrets.token_bytes(16), **_ARGON).derive_phc_encoded(password.encode())


def password_matches(password: str, stored: str) -> bool:
    with _hashing:
        if stored.startswith("scrypt$"):  # made before Argon2id; replaced at the next sign-in
            _, n, r, p, salt, digest = stored.split("$")
            made = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=int(n), r=int(r), p=int(p),
                                  maxmem=64 * 1024 * 1024, dklen=32)
            return secrets.compare_digest(made.hex(), digest)
        try:
            Argon2id.verify_phc_encoded(password.encode(), stored)
            return True
        except InvalidKey:
            return False


# Checked when the email is unknown, so a wrong email takes as long as a wrong password.
_NOBODY = hash_password(secrets.token_urlsafe(32))


def _good_password(password: str, email: str) -> None:
    if password.lower() in _COMMON or password.lower() == email:
        raise HTTPException(422, "That password is one of the first anyone would guess. Pick another.")


def _email(raw: str) -> str:
    email = raw.strip().lower()
    if not _EMAIL.match(email):
        raise HTTPException(422, "That email address doesn't look complete.")
    return email


def _recovery_code() -> str:
    """No email is sent, so this code, shown once, is the way back in after a forgotten password."""
    return "".join(secrets.choice(CODE_LETTERS) for _ in range(20))


# ---------- who is asking ----------

def user_for_access(db: Session, token: str | None) -> User | None:
    if not token:
        return None
    found = db.execute(select(User, UserSession, AccessToken.expires_at)
                       .join(UserSession, UserSession.user_id == User.id)
                       .join(AccessToken, AccessToken.session_id == UserSession.id)
                       .where(AccessToken.token_hash == hash_token(token), AccessToken.expires_at > now(),
                              UserSession.expires_at > now())).first()
    if not found:
        return None
    user, session, until = found
    if not session.confirmed and until >= session.rotated_at + timedelta(minutes=ACCESS_MINUTES):
        session.confirmed = True  # it came with the newest cookie, so that cookie arrived (see _find_session)
        db.commit()
    return user


def current_user(authorization: str | None = Header(None), db: Session = Depends(get_db)) -> User | None:
    """The signed-in person, or None for a guest. A token that no longer works is an error, not a guest: otherwise
    a student's answers would quietly be saved to nobody."""
    if not authorization:
        return None
    user = user_for_access(db, authorization.removeprefix("Bearer ").strip())
    if not user:
        raise HTTPException(401, "Your sign-in has expired. Sign in again.")
    return user


def require_user(user: User | None = Depends(current_user)) -> User:
    if not user:
        raise HTTPException(401, "Sign in first.")
    return user


def owns(user: User | None, room: Classroom) -> bool:
    return user is not None and room.owner_id == user.id


def student_identity(user: User | None, key: str | None, classroom_id: int = 0, name: str = "") -> str:
    """Whose progress an answer belongs to: the account when signed in, else the browser's private key."""
    return f"user:{user.id}" if user else student_id_for(key, classroom_id, name)


# ---------- sessions ----------

def _same_site(sec_fetch_site: str | None = Header(None)) -> None:
    """Every current browser says where a request came from. The cookie is SameSite=Strict too; this also stops
    another site from signing a visitor in to an account they didn't choose."""
    if sec_fetch_site in ("cross-site", "same-site"):
        raise HTTPException(403, "That request came from another site.")


def _limit(request: Request) -> None:
    # The site forwards these calls, so the visitor's own address is in Vercel's header. A direct caller could fake
    # it, which is why there is also a limit for the whole server and one per email address.
    ratelimit.check("auth_ip", request.headers.get("x-vercel-forwarded-for") or request_ip(request))
    ratelimit.check("auth")


def _start_session(db: Session, request: Request, response: Response, user: User) -> UserSession:
    token = secrets.token_urlsafe(32)
    db.execute(delete(UserSession).where(UserSession.user_id == user.id, UserSession.expires_at < now()))
    row = UserSession(user_id=user.id, token_hash=hash_token(token), expires_at=now() + timedelta(days=SESSION_DAYS),
                      device=device_name(request.headers.get("user-agent")))
    db.add(row)
    db.flush()
    _set_cookie(response, token)
    return row


def _set_cookie(response: Response, token: str) -> None:
    response.set_cookie(COOKIE, token, max_age=SESSION_DAYS * 86_400, path="/", secure=True, httponly=True,
                        samesite="strict")


def _clear_cookie(response: Response) -> None:
    response.delete_cookie(COOKIE, path="/", secure=True, httponly=True, samesite="strict")


def _signed_in(db: Session, response: Response, user: User, session: UserSession, recovery: str | None = None) -> SignedIn:
    """A fresh access token for this browser, with who it belongs to."""
    token = secrets.token_urlsafe(32)
    db.execute(delete(AccessToken).where(AccessToken.session_id == session.id, AccessToken.expires_at < now()))
    db.add(AccessToken(token_hash=hash_token(token), session_id=session.id,
                       expires_at=now() + timedelta(minutes=ACCESS_MINUTES)))
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return SignedIn(account=_account(user), access_token=token, expires_in=ACCESS_MINUTES * 60, recovery_code=recovery)


def _account(user: User) -> AccountOut:
    return AccountOut(name=user.name, email=user.email, role=user.role, two_step=user.totp_on)


GRACE = timedelta(seconds=60)  # two tabs can send the same token at the same moment


def _find_session(db: Session, token: str | None, lock: bool = False) -> UserSession | None:
    """The session a cookie belongs to. Its token is replaced at every refresh, and the one before it still works for
    a minute, or longer if the browser never received the new one, because an answer can get lost on a school network.
    After that, the old one can only be a copy, so the whole session ends."""
    if not token:
        return None
    mine = hash_token(token)
    find = select(UserSession).where(or_(UserSession.token_hash == mine, UserSession.prev_hash == mine),
                                     UserSession.expires_at > now())
    row = db.scalar(find.with_for_update() if lock else find)
    if row and row.token_hash == mine:
        row.confirmed = True
    elif row and row.confirmed and row.rotated_at < now() - GRACE:
        audit.record(db, "copied_sign_in", row.user_id, row.device)
        db.delete(row)
        db.commit()
        return None
    return row


def cookie_session(token: str | None = Cookie(None, alias=COOKIE), db: Session = Depends(get_db)) -> UserSession:
    row = _find_session(db, token)
    if not row:
        raise HTTPException(401, "You're signed out.")
    return row


def _with_password(db: Session, session: UserSession, password: str) -> User:
    """Changing how an account is opened, or deleting it, needs the password again."""
    user = db.get(User, session.user_id)
    ratelimit.check("auth_email", f"sure:{user.id}")
    if not password_matches(password, user.password_hash):
        raise HTTPException(403, "That isn't your current password.")
    return user


auth = APIRouter(prefix="/api/auth", tags=["accounts"], dependencies=[Depends(_same_site)])


@auth.post("/signup", response_model=SignedIn, status_code=201)
def sign_up(body: SignUpIn, request: Request, response: Response, db: Session = Depends(get_db)):
    if body.website:  # honeypot
        raise HTTPException(400, "Could not create the account.")
    _limit(request)
    email = _email(body.email)
    _good_password(body.password, email)
    taken = HTTPException(409, "That email already has an account. Sign in instead.")
    if db.scalar(select(User.id).where(User.email == email)):
        raise taken
    recovery = _recovery_code()
    user = User(email=email, name=clean_name(body.name), role=body.role, password_hash=hash_password(body.password),
                recovery_hash=hash_token(recovery))
    db.add(user)
    try:
        db.flush()
    except IntegrityError as e:  # two sign-ups with one email at the same moment
        db.rollback()
        raise taken from e
    session = _start_session(db, request, response, user)
    audit.record(db, "signed_up", user.id, session.device)
    return _signed_in(db, response, user, session, recovery)


@auth.post("/login", response_model=SignedIn)
def log_in(body: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    _limit(request)
    email = _email(body.email)
    ratelimit.check("auth_email", f"login:{hash_token(email)}")
    user = db.scalar(select(User).where(User.email == email))
    if not password_matches(body.password, user.password_hash if user else _NOBODY) or not user:
        if user:
            audit.record(db, "wrong_password", user.id, device_name(request.headers.get("user-agent")))
            db.commit()
        raise HTTPException(401, "Wrong email or password.")
    if user.totp_on:
        db.refresh(user, with_for_update=True)
        twostep.check(user, body.code)
    if user.password_hash.startswith("scrypt$"):
        user.password_hash = hash_password(body.password)
    session = _start_session(db, request, response, user)
    audit.record(db, "signed_in", user.id, session.device)
    return _signed_in(db, response, user, session)


@auth.post("/reset", response_model=SignedIn)
def reset_password(body: ResetIn, request: Request, response: Response, db: Session = Depends(get_db)):
    """Forgotten password: the recovery code opens the account, signs out every browser and is replaced."""
    _limit(request)
    email = _email(body.email)
    ratelimit.check("auth_email", f"reset:{hash_token(email)}")
    user = db.scalar(select(User).where(User.email == email).with_for_update())
    code = re.sub(r"[^A-Z0-9]", "", body.recovery_code.upper())
    if not token_matches(code, user.recovery_hash if user else "0" * 64) or not user:
        raise HTTPException(401, "That email and recovery code don't go together.")
    twostep.check(user, body.code)  # or a stolen recovery code would be a way around it
    _good_password(body.new_password, email)
    recovery = _recovery_code()
    user.password_hash, user.recovery_hash = hash_password(body.new_password), hash_token(recovery)
    db.execute(delete(UserSession).where(UserSession.user_id == user.id))
    session = _start_session(db, request, response, user)
    audit.record(db, "password_reset", user.id, session.device)
    return _signed_in(db, response, user, session, recovery)


@auth.post("/refresh", response_model=SignedIn)
def refresh(request: Request, response: Response, token: str | None = Cookie(None, alias=COOKIE),
            db: Session = Depends(get_db)):
    """Swap the cookie for a new one and a new access token. Coming back within 30 days keeps someone signed in."""
    session = _find_session(db, token, lock=True)
    if not session:
        raise HTTPException(401, "You're signed out.")
    mine = hash_token(token)
    if session.token_hash == mine or session.rotated_at < now() - GRACE:
        fresh = secrets.token_urlsafe(32)
        session.prev_hash, session.token_hash, session.confirmed = mine, hash_token(fresh), False
        session.rotated_at = session.last_seen = now()
        session.expires_at = now() + timedelta(days=SESSION_DAYS)
        session.device = device_name(request.headers.get("user-agent"))
        _set_cookie(response, fresh)
    # else: another tab has just been given the new cookie, and this browser has it too
    return _signed_in(db, response, db.get(User, session.user_id), session)


@auth.post("/logout")
def log_out(response: Response, token: str | None = Cookie(None, alias=COOKIE), db: Session = Depends(get_db)):
    if session := _find_session(db, token):
        audit.record(db, "signed_out", session.user_id, session.device)
        db.delete(session)
        db.commit()
    _clear_cookie(response)
    return {"status": "signed out"}


@auth.post("/logout-others")
def log_out_others(session: UserSession = Depends(cookie_session), db: Session = Depends(get_db)):
    gone = db.execute(delete(UserSession).where(UserSession.user_id == session.user_id, UserSession.id != session.id))
    if gone.rowcount:
        audit.record(db, "others_signed_out", session.user_id, str(gone.rowcount))
    db.commit()
    return {"signed_out": gone.rowcount}


@auth.post("/devices", response_model=list[DeviceOut])
def my_devices(session: UserSession = Depends(cookie_session), db: Session = Depends(get_db)):
    """Every browser signed in to this account, the latest first."""
    rows = db.scalars(select(UserSession).where(UserSession.user_id == session.user_id, UserSession.expires_at > now())
                      .order_by(UserSession.last_seen.desc()).limit(50))
    return [DeviceOut(id=r.id, device=r.device, signed_in=r.created_at, last_seen=r.last_seen, here=r.id == session.id)
            for r in rows]


@auth.post("/devices/{device_id}/sign-out")
def sign_out_device(device_id: int, session: UserSession = Depends(cookie_session), db: Session = Depends(get_db)):
    row = db.scalar(select(UserSession).where(UserSession.id == device_id, UserSession.user_id == session.user_id))
    if row:
        audit.record(db, "device_signed_out", session.user_id, row.device)
        db.delete(row)
        db.commit()
    return {"status": "signed out"}


@auth.post("/activity", response_model=list[ActivityOut])
def my_activity(session: UserSession = Depends(cookie_session), db: Session = Depends(get_db)):
    """The last things that happened to this account, so its owner can spot what they didn't do."""
    rows = db.scalars(select(AuditLog).where(AuditLog.user_id == session.user_id).order_by(AuditLog.id.desc()).limit(20))
    return [ActivityOut(at=r.at, event=r.event, detail=r.detail) for r in rows]


@auth.post("/password")
def change_password(body: PasswordChangeIn, session: UserSession = Depends(cookie_session),
                    db: Session = Depends(get_db)):
    user = _with_password(db, session, body.password)
    _good_password(body.new_password, user.email)
    user.password_hash = hash_password(body.new_password)
    db.execute(delete(UserSession).where(UserSession.user_id == user.id, UserSession.id != session.id))
    audit.record(db, "password_changed", user.id, session.device)
    db.commit()
    return {"status": "changed"}


@auth.post("/recovery-code")
def new_recovery_code(body: PasswordIn, response: Response, session: UserSession = Depends(cookie_session),
                      db: Session = Depends(get_db)):
    user = _with_password(db, session, body.password)
    recovery = _recovery_code()
    user.recovery_hash = hash_token(recovery)
    audit.record(db, "new_recovery_code", user.id, session.device)
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return {"recovery_code": recovery}


@auth.post("/two-step/start", response_model=TwoStepStart)
def start_two_step(body: PasswordIn, response: Response, session: UserSession = Depends(cookie_session),
                   db: Session = Depends(get_db)):
    """A secret for the authenticator app. Nothing changes at sign-in until a code from the app has worked."""
    user = _with_password(db, session, body.password)
    if user.totp_on:
        raise HTTPException(409, "Two-step sign-in is already on.")
    secret = twostep.new_secret()
    user.totp_secret = vault.seal(secret, twostep.owner(user))
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return TwoStepStart(secret=secret, uri=twostep.uri(secret, user.email))


@auth.post("/two-step/confirm", response_model=BackupCodes)
def confirm_two_step(body: CodeIn, response: Response, session: UserSession = Depends(cookie_session),
                     db: Session = Depends(get_db)):
    ratelimit.check("auth_email", f"sure:{session.user_id}")
    user = db.get(User, session.user_id, with_for_update=True)
    if user.totp_on or not user.totp_secret:
        raise HTTPException(409, "Start again from the account page.")
    if not twostep.app_code_ok(user, body.code):
        raise HTTPException(422, "That code isn't right. Use the one showing now, and check your phone's clock is set by the network.")
    user.totp_on = True
    codes = twostep.new_backup_codes(user)
    audit.record(db, "two_step_on", user.id, session.device)
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return BackupCodes(account=_account(user), backup_codes=codes)


@auth.post("/two-step/off", response_model=AccountOut)
def stop_two_step(body: TwoStepOffIn, session: UserSession = Depends(cookie_session), db: Session = Depends(get_db)):
    user = _with_password(db, session, body.password)
    db.refresh(user, with_for_update=True)
    twostep.check(user, body.code)
    twostep.turn_off(user)
    audit.record(db, "two_step_off", user.id, session.device)
    db.commit()
    return _account(user)


@auth.post("/delete")
def delete_account(body: PasswordIn, response: Response, session: UserSession = Depends(cookie_session),
                   db: Session = Depends(get_db)):
    """The account, its classes and its revision history go. Answers given in other teachers' classes stay in those
    class totals, without a name."""
    user = _with_password(db, session, body.password)
    forget_student(db, f"user:{user.id}")
    audit.record(db, "account_deleted", user.id)
    db.delete(user)  # sessions and classes go with it
    db.commit()
    _clear_cookie(response)
    return {"status": "deleted"}


# ---------- what belongs to an account ----------

account = APIRouter(prefix="/api/account", tags=["accounts"])


@account.post("/name", response_model=AccountOut)
def rename(body: NameIn, user: User = Depends(require_user), db: Session = Depends(get_db)):
    user.name = clean_name(body.name)
    db.commit()
    return _account(user)


@account.get("/classes", response_model=list[MyClass])
def my_classes(before: Annotated[str, Query(max_length=8)] = "", limit: Annotated[int, Query(ge=1, le=200)] = 200,
               user: User = Depends(require_user), db: Session = Depends(get_db)):
    """Newest first, a page at a time: `before` is the code of the last class on the page before."""
    last = select(Classroom.id).where(Classroom.code == before.upper(), Classroom.owner_id == user.id).scalar_subquery()
    lessons = select(Lesson.classroom_id, func.count().label("n")).group_by(Lesson.classroom_id).subquery()
    rows = db.execute(select(Classroom, lessons.c.n).outerjoin(lessons, lessons.c.classroom_id == Classroom.id)
                      .where(Classroom.owner_id == user.id, Classroom.id < last if before else true())
                      .order_by(Classroom.id.desc()).limit(limit)).all()
    return [MyClass(code=r.code, title=r.title, created_at=r.created_at, lessons=n or 0) for r, n in rows]


@account.post("/classes/{code}/delete")
def delete_class(code: str, user: User = Depends(require_user), db: Session = Depends(get_db)):
    room = db.scalar(select(Classroom).where(Classroom.code == code.upper(), Classroom.owner_id == user.id))
    if not room:
        raise HTTPException(404, "You have no class with that code.")
    db.execute(delete(Classroom).where(Classroom.id == room.id))
    audit.record(db, "class_deleted", user.id, room.code)
    db.commit()
    return {"status": "deleted"}


@account.post("/claim", response_model=ClaimOut)
def claim(body: ClaimIn, user: User = Depends(require_user), db: Session = Depends(get_db)):
    """Move what was made on this device before signing in. Whoever holds the private key owns it; afterwards the
    key opens nothing, so only the account does."""
    ratelimit.check("claim", str(user.id))
    db.execute(select(User.id).where(User.id == user.id).with_for_update())  # one claim at a time
    classes = 0
    keys = {c.code.upper(): c.token for c in body.classes}
    for room in db.scalars(select(Classroom).where(Classroom.code.in_(keys), Classroom.owner_id.is_(None))
                           .with_for_update()):
        if token_matches(keys[room.code], room.teacher_token):
            room.owner_id, room.teacher_token = user.id, hash_token(secrets.token_urlsafe(32))
            classes += 1
    db.flush()
    answers = 0
    if body.student_key:
        if not is_student_key(body.student_key):
            raise HTTPException(422, "That progress code isn't complete. It has 20 letters and numbers.")
        answers = _move_progress(db, hash_token(body.student_key), f"user:{user.id}", user.name)
    db.commit()
    return ClaimOut(classes=classes, answers=answers)


def _move_progress(db: Session, old: str, new: str, name: str) -> int:
    """Hand one student's record to another id. Where both answered the same question, the first answer counts."""
    for model, same in ((Answer, ("lesson_id", "scene", "question")), (LostSignal, ("lesson_id", "scene")),
                        (Sketch, ("task_id",)), (Mark, ("lesson_id",))):
        first = aliased(model)
        db.execute(delete(model).where(
            model.student_id.in_((old, new)),
            select(first.id).where(first.student_id.in_((old, new)), first.id < model.id,
                                   and_(*(getattr(first, c) == getattr(model, c) for c in same))).exists())
            .execution_options(synchronize_session=False))
    moved = 0
    for model in (Answer, Review, Doubt, LostSignal, Sketch, Mark):
        done = db.execute(update(model).where(model.student_id == old).values(student_id=new, student=name))
        if model in (Answer, Review):
            moved += done.rowcount
    return moved


def forget_student(db: Session, student_id: str) -> None:
    """Cut every link between a student and their data. Revision history, drawings and marks are deleted; class answers stay
    in the class totals, but with no name, and under a fresh random id per class so they can't be joined up again."""
    db.execute(delete(Review).where(Review.student_id == student_id))
    db.execute(delete(Sketch).where(Sketch.student_id == student_id))
    db.execute(delete(Mark).where(Mark.student_id == student_id))
    gone = literal(f"gone:{secrets.token_hex(12)}:")
    for model in (Answer, Doubt, LostSignal):
        db.execute(update(model).where(model.student_id == student_id).values(
            student="Former student", student_id=gone + cast(model.classroom_id, String)))
