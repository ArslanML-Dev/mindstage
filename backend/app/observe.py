"""What the server is doing: one JSON log line per request, response times per route, and optional tracing.

- Every answer carries X-Request-ID, and the log line for it has the same id.
- Routes are logged as patterns (/api/classrooms/{code}), so class codes and keys never reach the logs.
- Every five minutes with traffic, each route's median and 95th percentile time is logged ("latency").
- With OTEL_EXPORTER_OTLP_ENDPOINT set, requests, SQL and Gemini calls are also sent as OpenTelemetry traces.
"""
import json
import logging
import os
import secrets
import time
from collections import defaultdict, deque
from contextlib import contextmanager
from contextvars import ContextVar

from . import awake

request_id: ContextVar[str] = ContextVar("request_id", default="")
log = logging.getLogger("uvicorn.error")
EVERY = 300  # seconds between latency summaries
SLOW_MS = 2_000  # a p95 above this is logged as a warning
_AI = ("lesson", "ask", "explain", "insights", "said", "cue", "challenge", "coach", "sketch-check", "stuck", "plan", "basics")
_times: dict[str, deque] = defaultdict(lambda: deque(maxlen=500))
_last = time.monotonic()


class JsonLines(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        line = {"t": self.formatTime(record, "%Y-%m-%dT%H:%M:%S%z"), "level": record.levelname, "msg": record.getMessage(),
                **getattr(record, "data", {})}
        if rid := request_id.get():
            line.setdefault("request_id", rid)
        if record.exc_info:
            line["error"] = self.formatException(record.exc_info)
        return json.dumps(line, ensure_ascii=False)


def json_logs() -> None:
    """Uvicorn's own access line shows full paths, so it is replaced by the one below."""
    for handler in logging.getLogger("uvicorn").handlers:
        handler.setFormatter(JsonLines())
    logging.getLogger("uvicorn.access").disabled = True


def percentile(values, part: float) -> int:
    ordered = sorted(values)
    return round(ordered[min(len(ordered) - 1, int(len(ordered) * part))])


def _summary() -> None:
    global _last
    if time.monotonic() - _last < EVERY:
        return
    _last = time.monotonic()
    for route, times in list(_times.items()):
        p95, waits_for_ai = percentile(times, 0.95), route.rstrip("/").rsplit("/", 1)[-1] in _AI
        level = logging.WARNING if p95 > SLOW_MS and not waits_for_ai else logging.INFO
        log.log(level, "latency", extra={"data": {"route": route, "requests": len(times), "p50_ms": percentile(times, 0.5), "p95_ms": p95}})
    _times.clear()


class Observe:
    """ASGI middleware: request id, one line per request, and timings."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        rid, start, status = secrets.token_hex(8), time.monotonic(), 500
        token = request_id.set(rid)

        async def tagged(message):
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                message["headers"] = [*message.get("headers", []), (b"x-request-id", rid.encode())]
            await send(message)

        try:
            await self.app(scope, receive, tagged)
        finally:
            ms, route = (time.monotonic() - start) * 1000, getattr(scope.get("route"), "path", "(no such page)")
            if route != "/api/health":
                awake.visited()
                name = f"{scope['method']} {route}"
                _times[name].append(ms)
                log.info("request", extra={"data": {"route": name, "status": status, "ms": round(ms)}})
                _summary()
            request_id.reset(token)


_tracer = None


def start_tracing(app, engine) -> bool:
    """Imported only when it is switched on: the packages take memory a free server doesn't have to spare."""
    global _tracer
    if not os.environ.get("OTEL_EXPORTER_OTLP_ENDPOINT"):
        return False
    from opentelemetry import trace
    from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
    from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
    from opentelemetry.instrumentation.sqlalchemy import SQLAlchemyInstrumentor
    from opentelemetry.sdk.resources import Resource
    from opentelemetry.sdk.trace import TracerProvider
    from opentelemetry.sdk.trace.export import BatchSpanProcessor
    provider = TracerProvider(resource=Resource.create({"service.name": "mindstage-api"}))
    provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))
    trace.set_tracer_provider(provider)
    # Socket addresses carry sign-in tokens, so they are never traced.
    FastAPIInstrumentor.instrument_app(app, excluded_urls="/ws/,/api/health")
    SQLAlchemyInstrumentor().instrument(engine=engine)
    _tracer = trace.get_tracer("mindstage")
    return True


@contextmanager
def span(name: str, **about):
    if not _tracer:
        yield
        return
    with _tracer.start_as_current_span(name, attributes=about):
        yield
