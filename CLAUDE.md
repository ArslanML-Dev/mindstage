# MindStage: notes for Claude Code

AI classroom: a teacher's notes become a live lesson (Gemini), students follow over WebSockets, doubts are answered by RAG over the notes (pgvector).

## Stack
- `backend/`: Python 3.12, FastAPI, WebSockets, Pydantic v2, SQLAlchemy 2, Alembic, Postgres + pgvector, google-genai.
- `frontend/`: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4.
- Deploy: backend Docker on Render (`render.yaml`), DB on Neon, frontend on Vercel. CI: `.github/workflows/ci.yml`.

## Key files
- `backend/app/main.py` routes · `ai.py` Gemini lesson + embeddings · `rag.py` vector search · `live.py` WebSocket rooms · `schemas.py` lesson validation · `notes.py` PDF/DOCX/text parsing · `progress.py` learning loop (Leitner replay, weak topics, who needs help) · `accounts.py` sign-up, sessions, ownership, claiming guest work · `cache.py` shared AI cache · `security.py` token hashing, headers, body cap · `ratelimit.py` limits + socket token bucket.
- `backend/alembic/` migrations · `backend/tests/` pytest (needs a real Postgres with pgvector).
- `frontend/app/board` smartboard mode (main mode: topic in, full-screen lesson); `frontend/app/{teach,class,join}` online live class; `frontend/app/me` student plan and progress; `frontend/app/teach/overview` report across classes; `class/[code]/{story,revise,handout}` self-paced pages · `frontend/app/{signin,account,privacy}` accounts · `frontend/lib/account.ts` tokens and signed-in state (`/api/auth/*` is proxied by `next.config.ts` so the cookie is first-party) · `frontend/lib/api.ts` REST client · `frontend/lib/useLive.ts` WebSocket hook · `frontend/lib/qr.ts` QR encoder · `frontend/components/` scene and visual renderers.

## Commands
```bash
docker run -d --name pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=mindstage_test -p 5432:5432 pgvector/pgvector:pg16
cd backend && pip install -r requirements-dev.txt
alembic upgrade head
uvicorn app.main:app --reload        # http://localhost:8000/docs
pytest -q                            # tests force demo mode, no Gemini calls
cd frontend && npm ci && npm run build
NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev
```

## Rules
- Make minimal, focused diffs. Don't reformat or refactor code you weren't asked to touch.
- Don't add dependencies without asking. Pin exact versions in `requirements.txt`.
- Never read or print `.env` files or keys. Without `GEMINI_API_KEY` the app runs in demo mode; keep that working.
- Schema changes need an Alembic migration.
- Keep live state in Postgres, not process memory (see `docs/SYSTEM_DESIGN.md`). Per-IP limits must allow a whole school on one IP.
- Lesson JSON must still pass `schemas.py` validation; don't loosen it to make a test pass.
- Run `pytest -q` (backend) or `npm run build` (frontend) before saying a change works.
- Accounts are optional: starting and joining a class must keep working without one. Check permission with `require_teacher` / `require_student`, never by role.
- Visual identity is about to be redesigned. Don't add theatre words or props to new UI; use plain names. Current tokens `ink panel line spot curtain paper mist` in `globals.css`, Fraunces / Instrument Sans / IBM Plex Mono. Avoid generic dashboard styling.
- Next.js 16 differs from older versions: check `frontend/node_modules/next/dist/docs/` before using an unfamiliar API.
