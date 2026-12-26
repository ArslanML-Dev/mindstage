"""Two-step sign-in: six-digit codes from any authenticator app (TOTP, RFC 6238) and one-time backup codes.

Off unless someone turns it on, and it only turns on after a code from the app has worked once, so a setup that was
left halfway can't lock anyone out.
"""
import base64
import hashlib
import hmac
import re
import secrets
import time
from urllib.parse import quote

from fastapi import HTTPException

from . import vault
from .db import User
from .security import CODE_LETTERS, hash_token

STEP = 30  # seconds one code lasts
NEEDS_CODE = 428  # the password was right; the page asks for the code next
BACKUPS = 8


def new_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode()


def code_at(secret: str, step: int) -> str:
    digest = hmac.new(base64.b32decode(secret), step.to_bytes(8, "big"), hashlib.sha1).digest()
    at = digest[-1] & 15
    return f"{(int.from_bytes(digest[at:at + 4], 'big') & 0x7FFFFFFF) % 1_000_000:06d}"


def uri(secret: str, email: str) -> str:
    name = quote(email)
    name = name if len(name) <= 90 else "account"  # the site's QR codes hold about 200 letters
    return f"otpauth://totp/MindStage:{name}?secret={secret}&issuer=MindStage"


def owner(user: User) -> str:
    return f"totp:{user.id}"


def app_code_ok(user: User, code: str) -> bool:
    """Accepts the code before and after too, because phone clocks drift. A code works once."""
    code = re.sub(r"\D", "", code)
    here, secret = int(time.time()) // STEP, vault.unseal(user.totp_secret, owner(user))
    for step in (here - 1, here, here + 1):
        if step > user.totp_step and secrets.compare_digest(code_at(secret, step), code):
            user.totp_step, user.totp_secret = step, vault.seal(user.totp_secret, owner(user))
            return True
    return False


def new_backup_codes(user: User) -> list[str]:
    codes = ["".join(secrets.choice(CODE_LETTERS) for _ in range(10)) for _ in range(BACKUPS)]
    user.backup_codes = [hash_token(c) for c in codes]
    return codes


def check(user: User, code: str) -> None:
    """The second step, when this account has one. `user` must be locked, or one code could be used twice at once."""
    if not user.totp_on:
        return
    if not code.strip():
        raise HTTPException(NEEDS_CODE, "Type the 6-digit code from your authenticator app.")
    if app_code_ok(user, code):
        return
    used = hash_token(re.sub(r"[^A-Z0-9]", "", code.upper()))
    if used not in user.backup_codes:
        raise HTTPException(401, "That code isn't right. Codes change every 30 seconds, so try the one showing now.")
    user.backup_codes = [c for c in user.backup_codes if c != used]


def turn_off(user: User) -> None:
    user.totp_secret, user.totp_on, user.totp_step, user.backup_codes = None, False, 0, []
