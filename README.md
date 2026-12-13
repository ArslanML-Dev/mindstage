# MindStage

**An AI classroom that turns a teacher's notes into a live, visual lesson.**

**Live:** https://mindstage-ai.vercel.app &nbsp;·&nbsp; [![CI](https://github.com/ArslanML-Dev/mindstage/actions/workflows/ci.yml/badge.svg)](https://github.com/ArslanML-Dev/mindstage/actions/workflows/ci.yml)

A teacher uploads notes (PDF, Word, text or a photo). Gemini turns them into a short lesson of scenes, each with a story, an analogy, an interactive visual (flowchart, chart, slider or key facts) and checkpoint questions. Students join with a 6-letter code and follow the teacher's screen live over WebSockets. Their answers come back to the teacher as a live chart, and their doubts are answered only from the teacher's own notes (RAG with pgvector), with the source passages shown.

## Why I built it

I lived this problem as a student. One teacher talks, a board fills up, and we spend the class copying instead of understanding.

A meta-analysis of **225 studies** of undergraduate STEM teaching found that students in traditional lecture courses were **1.5 times more likely to fail** than students in courses with active learning (**34% vs 22%**), and exam scores went up by about **6%** with active learning. ([Freeman et al., *PNAS*, 2014](https://doi.org/10.1073/pnas.1319030111))

MindStage tries to get a class some of that without asking the teacher to redesign the course: their own notes become visual scenes, live checkpoint questions and a doubt-solver that only answers from those notes, and the teacher sees in real time who understood.

## Architecture

```
 Next.js 16 (Vercel)                FastAPI (Docker on Render)              Neon Postgres + pgvector
 ───────────────────                ──────────────────────────              ────────────────────────
 /teach  teacher console  ──REST──▶ POST /classrooms/{code}/lesson  ──▶ Gemini → validated JSON lesson
                                     │ chunk notes → Gemini embeddings ──▶ note_chunks (vector(768), HNSW)
 /class  student view     ──REST──▶ POST /classrooms/{code}/ask    ──▶ top-4 cosine search → grounded answer
         ▲     │                     │
         └─WS──┴──────────────────▶ /ws/{code}  scene sync · answers · live stats · presence · doubts
```

Three decisions worth knowing about:

- **The model's output is never trusted as-is.** Every lesson is parsed into a strict Pydantic schema (scene count, MCQ shape, chart lengths, flowchart edges that point to real nodes). If it fails, it is retried up to 3 times. See `backend/app/schemas.py`.
- **Slider formulas run in the browser, so they are whitelisted.** Only `x`, numbers, arithmetic and a few `Math` functions get through (`is_safe_formula` in `schemas.py`).
- **Doubts are answered from the notes, not from the model's memory.** Notes are split into 120-word chunks with 30-word overlap, embedded, and the top 4 by cosine distance go into the prompt with the question (`backend/app/rag.py`).

Without a `GEMINI_API_KEY` the app runs in **demo mode** with a built-in lesson and hash embeddings, so it works end to end anywhere, including CI.

## Where to find things

| If you want to see… | Open |
|---|---|
| All HTTP routes and the WebSocket endpoint | [`backend/app/main.py`](backend/app/main.py) |
| Lesson generation, model fallbacks, embeddings, demo mode | [`backend/app/ai.py`](backend/app/ai.py) |
| Lesson schema and validation rules | [`backend/app/schemas.py`](backend/app/schemas.py) |
| RAG: chunking, indexing, vector search | [`backend/app/rag.py`](backend/app/rag.py) |
| Live rooms: join, leave, broadcast to students or teachers | [`backend/app/live.py`](backend/app/live.py) |
| PDF / DOCX / text parsing | [`backend/app/notes.py`](backend/app/notes.py) |
| Tables (classrooms, lessons, note chunks, answers, doubts) | [`backend/app/db.py`](backend/app/db.py), migrations in [`backend/alembic/versions/`](backend/alembic/versions) |
| Tests | [`backend/tests/`](backend/tests): API, schema validation, WebSocket flow |
| Teacher console | [`frontend/app/teach/[code]/page.tsx`](frontend/app/teach/[code]/page.tsx) |
| Student view | [`frontend/app/class/[code]/page.tsx`](frontend/app/class/[code]/page.tsx) |
| WebSocket hook used by both | [`frontend/lib/useLive.ts`](frontend/lib/useLive.ts) |
| How each visual type is drawn | [`frontend/components/Visual.tsx`](frontend/components/Visual.tsx) |

```
backend/
  app/          FastAPI app: routes, AI, RAG, live rooms, schemas, DB models
  alembic/      database migrations
  tests/        pytest, runs against a real Postgres with pgvector
frontend/
  app/          pages: / , /teach, /teach/[code], /join, /class/[code]
  components/   scene and visual renderers
  lib/          REST client and WebSocket hook
render.yaml     backend deploy (Render)
.github/        CI: pytest, Docker build, Next.js build
```

## Stack

| Layer | Stack |
|---|---|
| Backend | Python 3.12, FastAPI, WebSockets, Pydantic v2, SQLAlchemy 2, Alembic |
| Data | Neon Postgres + pgvector (HNSW cosine index) |
| AI | Google Gemini (`gemini-3.8-flash` with fallbacks, `gemini-embedding-001` at 768 dims) |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| DevOps | Docker, GitHub Actions (pytest against a real pgvector service, Docker build, Next.js build) |

## Run it locally

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=mindstage_test -p 5432:5432 pgvector/pgvector:pg16

cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env            # set DATABASE_URL; GEMINI_API_KEY is optional
alembic upgrade head
uvicorn app.main:app --reload   # http://localhost:8000/docs
pytest -q                       # forces demo mode, no Gemini calls

cd ../frontend
npm install
NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev   # http://localhost:3000
```

## Deploy

- **Database:** Neon (AWS Singapore) with pgvector. The backend runs `alembic upgrade head` on every boot.
- **Backend:** Render Blueprint (`render.yaml`) builds the Docker image. Set `DATABASE_URL` to the Neon pooled connection string, plus `GEMINI_API_KEY` and `CORS_ORIGINS`.
- **Frontend:** Vercel, root directory `frontend`, with `NEXT_PUBLIC_API_URL` pointing at the Render URL.

## What's next

Voice narration, teacher accounts, lesson history and analytics.

## Author

Designed and built by [Arslan Khan](https://github.com/ArslanML-Dev).
