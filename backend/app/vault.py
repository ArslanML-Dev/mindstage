"""Encryption for the few fields that must be readable again (AES-256-GCM). Everything else secret is only a hash.

The key is FIELD_KEY in the server's settings, never in the database, so a stolen database copy can't be read.
Without the key, values are stored as they are and are encrypted the next time they are used after it is set.
Losing the key means people with two-step sign-in need it turned off by hand, so it should never be changed.
"""
import base64
import hashlib
import os

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi import HTTPException

from .config import get_settings

_MARK = "v1:"


def _cipher() -> AESGCM | None:
    key = get_settings().field_key
    return AESGCM(hashlib.sha256(b"mindstage fields" + key.encode()).digest()) if key else None


def seal(value: str, owner: str) -> str:
    """`owner` ties the value to one row, so it can't be copied onto another account."""
    cipher = _cipher()
    if not cipher or value.startswith(_MARK):
        return value
    nonce = os.urandom(12)
    return _MARK + base64.b64encode(nonce + cipher.encrypt(nonce, value.encode(), owner.encode())).decode()


def unseal(value: str, owner: str) -> str:
    if not value.startswith(_MARK):
        return value
    raw, cipher = base64.b64decode(value[len(_MARK):]), _cipher()
    try:
        if cipher:
            return cipher.decrypt(raw[:12], raw[12:], owner.encode()).decode()
    except InvalidTag:
        pass
    raise HTTPException(503, "Two-step sign-in isn't available right now. Try again later.")
