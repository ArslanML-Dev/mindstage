<p align="center">
  <img src="docs/assets/banner.png" alt="MindStage: a teacher's notes become a live lesson on every student's screen">
</p>

<p align="center">
  <a href="https://mindstage-ai.vercel.app"><b>Open the live app →</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/ArslanML-Dev/mindstage/actions/workflows/ci.yml"><img src="https://github.com/ArslanML-Dev/mindstage/actions/workflows/ci.yml/badge.svg" alt="CI" align="center"></a>
  &nbsp;·&nbsp; FastAPI · pgvector · Gemini · WebSockets · Next.js 16
</p>

---

I've lived this problem as a student: one teacher talks, a board fills up, and we spend the class copying instead of understanding. MindStage is the class I wanted instead. The teacher drops in their notes, Gemini turns them into a short visual lesson, and every student follows it live on their own phone. When the teacher moves to the next scene, every phone moves with them. When students answer a checkpoint, the teacher watches the bars fill up.

<p align="center">
  <img src="docs/assets/live-class.gif" alt="The teacher clicks Next and the scene changes on a student's phone; students answer and the teacher's chart updates live" width="900">
  <br>
  <sub>A real class running on my laptop: one teacher and four students in separate browsers. Recorded in demo mode (no Gemini key), so the lesson is the built-in photosynthesis one.</sub>
</p>

## What happens in a class

```mermaid
sequenceDiagram
    autonumber
    actor T as Teacher
    participant API as FastAPI
    participant G as Gemini
    participant DB as Postgres + pgvector
    actor S as Students

    T->>API: upload notes (PDF / Word / text / photo)
    API->>G: notes → lesson JSON
    G-->>API: scenes, visuals, quiz
    API->>API: validate against the Pydantic schema (up to 3 tries)
    API->>DB: chunk notes, embed, store vectors
    S->>API: join with the 6-letter code (WebSocket)
    T->>API: next scene
    API-->>S: scene changes on every phone at once
    S->>API: checkpoint answer
    API-->>T: live answer chart
    S->>API: "why does the rate stop increasing?"
    API->>DB: 4 closest note chunks
    API->>G: answer using only these chunks
    G-->>API: answer
    API-->>S: answer + the passages it came from
```

<p align="center">
  <img src="docs/assets/teacher-console.png" alt="Teacher console: room code, current scene, live checkpoint answers and student doubts" width="900">
</p>

## The parts I'm proudest of

**The model's output is never trusted as-is.** Gemini is asked for JSON, and every lesson passes a strict Pydantic schema before anyone sees it: 2 to 6 scenes, every MCQ with exactly 4 options and one answer, chart labels and values of equal length, flowchart edges that point at nodes that exist. If it fails, it goes back for another try.

```mermaid
flowchart LR
    N[notes] --> G[Gemini]
    G --> V{"schemas.py<br/>valid?"}
    V -- yes --> L[lesson goes live]
    V -- "no, tries left" --> G
    V -- "no, 3rd try" --> E[clear error for the teacher]

    classDef gold fill:#f2b544,stroke:#f2b544,color:#0b0d12
    classDef ink fill:#141821,stroke:#3a4150,color:#eef1f6
    class L gold
    class N,G,V,E ink
```

**Slider formulas run in the browser, so they are whitelisted.** A lesson can include a slider like "light intensity → rate". The formula comes from the model, so only `x`, numbers, arithmetic and a few `Math` functions get through (`is_safe_formula` in [`schemas.py`](backend/app/schemas.py)). `alert(1)` is rejected, and there's a test for it.

**Doubts are answered from the notes, not from the model's memory.** Notes are cut into 120-word chunks with a 30-word overlap and embedded at 768 dimensions. A question pulls the 4 closest chunks by cosine distance (HNSW index), and the answer comes back with those passages attached, so a student can check it ([`rag.py`](backend/app/rag.py)).

**The class doesn't end when the bell rings.** Every lesson has three self-paced pages a student can open later:

- **Story mode** (`/class/CODE/story`) plays the scenes by itself with a narrator, at the student's own speed. The voice is the browser's own speech engine, so it costs nothing. Hindi narration is one Gemini translation per lesson, cached for the whole class.
- **Revise** (`/class/CODE/revise`) turns the checkpoint questions into flashcards on a Leitner schedule: a right answer waits 1, 3, 7, then 16 days; a wrong one comes back two cards later. Options are shuffled so you learn the answer, not its position. I picked these two ideas because practice testing and spaced practice are the two study methods rated "high utility" in [Dunlosky et al. (2013)](https://www.psychologicalscience.org/journals/pspi/1529100612453266/), and a [meta-analysis of 272 effect sizes](https://education.wsu.edu/documents/2018/01/rethinking-use-tests.pdf/) found practice tests beat re-studying (Adesope et al., 2017).
- **Handout** (`/class/CODE/handout`) prints the story, key points, a quiz and an answer key on plain paper, for students without a phone in class.

Teachers get **My classes** on `/teach`: every class this browser created, with no account and no password. The teacher key never leaves the device.

**Built to survive a real school, not just my laptop.** The things that break first when a whole class shows up, and what I did about each ([full write-up](docs/SYSTEM_DESIGN.md)):

| Problem | What MindStage does |
|---|---|
| 40 students tap "explain simpler" on the same scene | One Gemini call. Answers are cached in Postgres by lesson, scene and style, shared by every server instance. Repeated doubts are cached too. |
| The free server restarts mid-class | Nothing is lost: current scene, answers, doubts and "I'm lost" signals all live in Postgres. Sockets reconnect with backoff. |
| 60 students reload the lesson at once | The lesson has an ETag, so a reload is a 304 with no body. |
| A student (or a script) answers the same question 50 times | Only the first answer counts, enforced by a unique constraint, so live charts can't be stuffed. |
| A bot creates thousands of classes | Per-IP and global limits, plus a honeypot field that people never see. |
| Someone floods the live socket | 2 KB message cap, a token bucket per connection (5 messages/s), and a hard cut-off for clients that keep flooding. Max 300 sockets per class. |
| The database leaks | Teacher tokens are stored as SHA-256 hashes, so a leaked table doesn't hand out teacher access. |

**It runs anywhere without a key.** No `GEMINI_API_KEY` means demo mode: a built-in lesson and hash embeddings. That's how CI runs the whole test suite against a real Postgres with pgvector, and how the GIF above was recorded.

## Where to find things

| If you want to see… | Open |
|---|---|
| Every HTTP route and the WebSocket endpoint | [`backend/app/main.py`](backend/app/main.py) |
| Lesson generation, model fallbacks, embeddings, demo mode | [`backend/app/ai.py`](backend/app/ai.py) |
| The lesson schema and its rules | [`backend/app/schemas.py`](backend/app/schemas.py) |
| RAG: chunking, indexing, vector search | [`backend/app/rag.py`](backend/app/rag.py) |
| Live rooms: join, leave, broadcast | [`backend/app/live.py`](backend/app/live.py) |
| Rate limits and the per-socket token bucket | [`backend/app/ratelimit.py`](backend/app/ratelimit.py) |
| Shared AI cache in Postgres | [`backend/app/cache.py`](backend/app/cache.py) |
| Token hashing, name cleaning, body cap, security headers | [`backend/app/security.py`](backend/app/security.py) |
| PDF / DOCX / text parsing | [`backend/app/notes.py`](backend/app/notes.py) |
| Tables and migrations | [`backend/app/db.py`](backend/app/db.py), [`backend/alembic/versions/`](backend/alembic/versions) |
| Tests (API, schema rules, WebSocket flow, caching and security) | [`backend/tests/`](backend/tests) |
| Teacher console / student view | [`frontend/app/teach/[code]/page.tsx`](frontend/app/teach/[code]/page.tsx), [`frontend/app/class/[code]/page.tsx`](frontend/app/class/[code]/page.tsx) |
| The WebSocket hook both screens use | [`frontend/lib/useLive.ts`](frontend/lib/useLive.ts) |
| Story mode, revision, handout | [`frontend/app/class/[code]/story`](frontend/app/class/[code]/story/page.tsx), [`revise`](frontend/app/class/[code]/revise/page.tsx), [`handout`](frontend/app/class/[code]/handout/page.tsx) |
| Leitner schedule / My classes | [`frontend/lib/revise.ts`](frontend/lib/revise.ts), [`frontend/lib/classes.ts`](frontend/lib/classes.ts) |
| How flowcharts, charts, sliders and key facts are drawn | [`frontend/components/Visual.tsx`](frontend/components/Visual.tsx) |

```
backend/
  app/          routes, AI, RAG, live rooms, schemas, DB models
  alembic/      migrations
  tests/        pytest against a real Postgres + pgvector
frontend/
  app/          /  ·  /teach  ·  /teach/[code]  ·  /join  ·  /class/[code] (+ /story, /revise, /handout)
  components/   scene and visual renderers
  lib/          REST client and WebSocket hook
docs/           SYSTEM_DESIGN.md: scaling, caching, security
render.yaml     backend deploy
.github/        CI: pytest, Docker build, Next.js build
```

## Run it

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=mindstage_test -p 5432:5432 pgvector/pgvector:pg16

cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env            # DATABASE_URL; GEMINI_API_KEY is optional
alembic upgrade head
uvicorn app.main:app --reload   # http://localhost:8000/docs
pytest -q                       # forces demo mode, no Gemini calls

cd ../frontend
npm install
NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev   # http://localhost:3000
```

Open `/teach` in one window and `/join` in another (or on your phone) to watch them sync.

**Deploy:** Neon Postgres with pgvector · backend as a Docker service on Render (`render.yaml`, runs `alembic upgrade head` on boot) · frontend on Vercel with `NEXT_PUBLIC_API_URL` pointing at the backend.

## Why it matters

A meta-analysis of **225 studies** of undergraduate STEM teaching found students in traditional lectures were **1.5 times more likely to fail** than students in active-learning courses (**34% vs 22%**). ([Freeman et al., *PNAS*, 2014](https://doi.org/10.1073/pnas.1319030111)) MindStage tries to give an ordinary class some of that, without asking the teacher to redesign anything.

**Next:** measure how often RAG answers stay grounded in the notes, and a teacher view of revision progress (opt-in).

---

<sub>Designed and built by <a href="https://github.com/ArslanML-Dev">Arslan Khan</a>.</sub>
