# Contributing

## Set up

The commands are in [Run it](README.md#run-it) in the README. No Gemini key is needed: without one the app runs in a labelled demo mode.

## Before you open a pull request

```bash
cd backend && pytest -q            # needs the Postgres from the README, never calls Gemini
cd ../frontend && npm run build    # type checks and builds
```

[CI](.github/workflows/ci.yml) runs both and builds the Docker image. The API goes live only after CI passes.

## Where code goes

- **Backend:** routes in `backend/app/main.py` or the file for that subject, such as `study.py`. The [code map](docs/DETAILS.md#where-to-find-things) lists them.
- **Pages:** `frontend/app/`. Shared parts go in `frontend/components/`, logic in `frontend/lib/`.
- **Tests:** `backend/tests/test_<subject>.py`.

## Rules worth knowing

- A change to a table needs an Alembic migration.
- A lesson must still pass `backend/app/schemas.py`. Don't loosen the schema to make a test pass.
- What a live class needs stays in Postgres, not in the server's memory.
- Starting and joining a class must keep working without an account.
- Design for light and dark, and give every movement a reduced-motion version.
- Never commit `.env` files or keys.

Commits say what changed, one change each. Add a line to the [changelog](CHANGELOG.md) when people using the app would notice it.
