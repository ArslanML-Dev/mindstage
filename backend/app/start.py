"""How the server starts in production: `python -m app.start`.

Render's free plan puts the server to sleep, so every start has someone waiting. Running Alembic each time meant
starting Python twice on a small share of one CPU. Now the database is asked which version it has, and Alembic only
runs when a migration is missing.
"""
import os
import re
from pathlib import Path

import psycopg
import uvicorn

from .config import get_settings

HERE = Path(__file__).resolve().parent.parent


def newest() -> str:
    """The last migration in alembic/versions: the one no other migration follows."""
    ids, followed = set(), set()
    for file in (HERE / "alembic" / "versions").glob("*.py"):
        text = file.read_text(encoding="utf-8")
        ids.update(re.findall(r"^revision(?:\s*:\s*\w+)?\s*=\s*[\"']([^\"']+)", text, re.M))
        followed.update(re.findall(r"^down_revision[^=\n]*=\s*[\"']([^\"']+)", text, re.M))
    last, = ids - followed
    return last


def is_current() -> bool:
    """False when a migration is missing, and also when that can't be told: Alembic then decides."""
    try:
        with psycopg.connect(get_settings().sqlalchemy_url.replace("+psycopg", "", 1), connect_timeout=20) as db:
            return db.execute("SELECT version_num FROM alembic_version").fetchall() == [(newest(),)]
    except (psycopg.Error, ValueError):
        return False


def main() -> None:
    if not is_current():
        from alembic import command
        from alembic.config import Config
        command.upgrade(Config(str(HERE / "alembic.ini")), "head")
    uvicorn.run("app.main:app", host="0.0.0.0", port=int(os.environ.get("PORT") or 8000), proxy_headers=True,
                timeout_graceful_shutdown=10)


if __name__ == "__main__":
    main()
