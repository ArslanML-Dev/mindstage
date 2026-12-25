"""Request hardening: client IP, token hashing, name cleaning, body size limit and security headers."""
import hashlib
import re
import secrets

from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

MAX_BODY = 11 * 1024 * 1024  # notes upload limit (10 MB) plus form overhead
_STUDENT_KEY = re.compile(r"^[A-HJ-NP-Z2-9]{20}\Z")
CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O or 1/I; the same letters student keys use
_CONTROL = re.compile(r"[\x00-\x1f\x7f<>]")

HEADERS = [
    (b"x-content-type-options", b"nosniff"),
    (b"x-frame-options", b"DENY"),
    (b"referrer-policy", b"no-referrer"),
    (b"permissions-policy", b"camera=(), microphone=(), geolocation=()"),
    (b"cross-origin-resource-policy", b"cross-origin"),
]


def hash_token(token: str) -> str:
    """Teacher tokens are stored as SHA-256 hashes (the token itself is 256 random bits)."""
    return hashlib.sha256(token.encode()).hexdigest()


def token_matches(token: str | None, stored_hash: str) -> bool:
    """Constant-time check of a presented token against the stored hash."""
    return bool(token) and secrets.compare_digest(hash_token(token), stored_hash)


def is_student_key(key: str | None) -> bool:
    return bool(key and _STUDENT_KEY.match(key))


def student_id_for(key: str | None, classroom_id: int = 0, name: str = "") -> str:
    """Who an answer belongs to. A student's browser makes a random 100-bit key; only its hash is stored, so the
    database can link one student's lessons without knowing who they are or being able to log in as them.
    Without a valid key the best we have is the name, which only means something inside one class."""
    if is_student_key(key):
        return hash_token(key)
    return f"name:{classroom_id}:{name.lower()}"


def clean_name(name: str, fallback: str = "Student") -> str:
    """Strip control characters and angle brackets from a display name and cap it at 40 chars."""
    cleaned = " ".join(_CONTROL.sub("", name or "").split())[:40]
    return cleaned or fallback


def client_ip(headers, peer: str | None) -> str:
    """Best-effort client IP behind Render/Cloudflare: CF header, else the last X-Forwarded-For hop."""
    cf = headers.get("cf-connecting-ip")
    if cf:
        return cf.strip()
    xff = headers.get("x-forwarded-for")
    if xff:
        return xff.split(",")[-1].strip()
    return peer or "unknown"


def request_ip(request: Request) -> str:
    return client_ip(request.headers, request.client.host if request.client else None)


class HardeningMiddleware:
    """Rejects oversized bodies early and adds security headers to every HTTP response."""

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        length = dict(scope["headers"]).get(b"content-length")
        if length and length.isdigit() and int(length) > MAX_BODY:
            return await JSONResponse({"detail": "That upload is too large (10 MB max)."}, 413)(scope, receive, send)

        async def send_with_headers(message):
            if message["type"] == "http.response.start":
                message.setdefault("headers", [])
                message["headers"] = list(message["headers"]) + HEADERS
            await send(message)

        await self.app(scope, receive, send_with_headers)


class RedactTokens:
    """Logging filter: teacher, student and access tokens travel in the WebSocket URL, so blank them out of server logs."""
    _TOKEN = re.compile(r"((?:token|key)=)[^&\s\"]+")

    def filter(self, record) -> bool:
        msg = record.getMessage()
        if "token=" in msg or "key=" in msg:
            record.msg, record.args = self._TOKEN.sub(r"\1[redacted]", msg), ()
        return True


def redact_server_logs() -> None:
    """Attach RedactTokens to uvicorn's loggers (the WebSocket 'accepted' line and the access log)."""
    import logging
    for name in ("uvicorn.error", "uvicorn.access"):
        logging.getLogger(name).addFilter(RedactTokens())
