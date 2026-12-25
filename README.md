<p align="center">
  <img src="docs/assets/title-hero.svg" alt="MindStage: every class is a performance" width="1000">
</p>

<h3 align="center">
  <a href="https://mindstage-ai.vercel.app">🎟&nbsp; Get a ticket: open the live app</a>
</h3>

<p align="center">
  <a href="https://github.com/ArslanML-Dev/mindstage/actions/workflows/ci.yml"><img src="https://github.com/ArslanML-Dev/mindstage/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/FastAPI-110a0b?style=flat-square&logo=fastapi&logoColor=f2b544" alt="FastAPI">
  <img src="https://img.shields.io/badge/pgvector-110a0b?style=flat-square&logo=postgresql&logoColor=f2b544" alt="pgvector">
  <img src="https://img.shields.io/badge/Gemini-110a0b?style=flat-square&logo=googlegemini&logoColor=f2b544" alt="Gemini">
  <img src="https://img.shields.io/badge/WebSockets-110a0b?style=flat-square&logo=socketdotio&logoColor=f2b544" alt="WebSockets">
  <img src="https://img.shields.io/badge/Next.js_16-110a0b?style=flat-square&logo=nextdotjs&logoColor=f2b544" alt="Next.js 16">
</p>

<br>

> ## *“One teacher talks, a board fills up, and we spend the class copying instead of understanding.”*
>
> I sat through that as a student. **MindStage is the class I wanted instead.** The teacher names a topic or brings their notes, and Gemini stages it on the classroom smartboard as a short visual lesson: the notes write themselves on a chalkboard at the side, and every idea becomes a picture the room can watch, a cycle, a comparison, a timeline or a slider you can drag. No phones needed. For online classes, students can scan a code and follow on their own screens.

<br>

<p align="center">
  <img src="docs/assets/stage.gif" alt="The homepage stage performs MindStage in three acts: notes become scenes, the class follows live on phones, and the lesson replays and is revised afterwards" width="760">
  <br><sub>The homepage explains itself: a small stage plays the product in three acts. Click any act, or hover to pause.</sub>
</p>

<br>

<h1 align="center"><img src="docs/assets/title-programme.svg" alt="The programme: tonight’s cast" width="900"></h1>

<p align="center"><img src="docs/assets/scroll.jpg" alt="The homepage scroll scene: a topic is typed, notes are chalked up, a cycle is drawn, then the camera pulls back to a classroom smartboard" width="900">
<br><sub>The homepage tells the story as you scroll: name a topic, the notes write themselves, the idea is drawn, and the camera pulls back to the classroom.</sub></p>

### Every class has a cast of eight. Six of them are AI.

| | Part | Played by | What they do |
|:-:|---|---|---|
| ✍️ | **The Playwright** | Gemini | Give it just a topic and it writes syllabus-level notes and a lesson from them. It's told never to invent numbers, so unsure facts become key points, not charts. |
| 🎬 | **The Director** | Gemini | Turns notes into 4–6 scenes and picks the right picture for each idea: cycle, comparison, timeline, flowchart, chart, slider or key facts. Output that breaks the schema goes back for another take. |
| 📷 | **The Scribe** | Gemini vision | Reads photos of handwritten notes and scanned PDFs, so a notebook page can be taught and searched. |
| 🔮 | **The Oracle** | Voice + RAG over the notes | Anyone in the room can ask the board out loud. It answers only from today's notes and shows the passages it used. |
| 🗒 | **The Prompter** | Gemini | Gives the teacher a cue card for every scene: what to say, what to ask the room, which mistake to watch for. |
| 🔊 | **The Narrator** | The browser's own voice | Reads any scene aloud on the board, and replays the lesson as a story in English or Hindi. |
| 🎛 | **The Stage Manager** | Autopilot | In an online class, moves on by itself and **holds the scene** while a quarter of the room taps “I'm lost”. |
| 🧠 | **The Coach** | Spaced revision + Gemini | Turns the quiz into flashcards that return after 1, 3, 7 and 16 days, plus a harder AI challenge round. |

<br>

<h1 align="center"><img src="docs/assets/title-act1.svg" alt="Act I: on the smartboard" width="900"></h1>

<p align="center"><img src="docs/assets/smartboard.jpg" alt="Smartboard mode at 1920 by 1080: a scene title in gold, the story in large type, a cycle diagram that lights each step in turn, and board notes written on a chalkboard at the side" width="900"></p>

**Most classes don't allow phones, so the main mode is the board.** The teacher types a topic at `/board` (or pastes notes, or uploads a PDF or a photo) and presses **Raise the curtain**. The lesson opens full screen, sized for the back row:

- **← →** or a presentation clicker moves the scenes. **F** is full screen.
- **Board notes** build up on a chalkboard at the side, one point at a time as the lesson moves, and print as a handout.
- **🔊 Narrate** reads the scene aloud. **🔦 Spotlight** turns the cursor into a stage light, to point at one part of a diagram.
- **🎤 Ask the board**: say a question out loud (Chrome and Edge listen; any browser can type it) and the answer comes from the notes, with its sources.
- **Online join** shows a QR code, in case some students are following from home.

<h1 align="center"><img src="docs/assets/title-act2.svg" alt="Act II: the live class" width="900"></h1>

<p align="center"><img src="docs/assets/teacher.jpg" alt="Teacher console: the class code as a ticket, the scene, autopilot, and the prompter's cue card" width="900"></p>

For online classes and labs where devices are allowed. Students **scan the QR code** (or type the six-letter ticket) and enter only their name. The teacher presses **Next** (or turns on **autopilot**) and every phone changes scene at the same moment. Answers rise as live bars, doubts arrive with their answers already written from the notes, and the **prompter** card under the stage tells the teacher what to say next.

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

<br>

<h1 align="center"><img src="docs/assets/title-act3.svg" alt="Act III: after the bell" width="900"></h1>

<p align="center"><img src="docs/assets/phones.jpg" alt="On a phone: the live class, story mode, and spaced revision with a challenge round" width="900"></p>

**The learning loop.** In a live class, every checkpoint answer goes somewhere afterwards:

- **💡 My progress** `/me` gives each student a short plan built from *their own* mistakes: what they got wrong, scenes they marked "I'm lost", and cards due for a refresh. Every topic is a light that comes up as it sticks. After a miss, **Why was mine wrong?** asks Gemini to explain that exact wrong option and write a new question on the same idea. [See a sample](https://mindstage-ai.vercel.app/me?sample).
- **🎭 Class report** `/teach/overview` lines up weak topics across all of a teacher's classes, says who needs help and why, and shows what revision has fixed. One tap puts the weakest topic back on the board. [See a sample](https://mindstage-ai.vercel.app/teach/overview?sample).
- **Accounts are optional.** Teachers and students can sign in to open their work on any device; without an account, a student is a random key in their own browser and the server keeps only its hash. Either way they can delete their progress. The numbers in both pages are counted from answers, never guessed by AI.

Every lesson also keeps three pages open after class:

- **▶ Story mode** `/class/CODE/story` plays the scenes by itself with a narrator, at the student's speed. The voice is the browser's own speech engine, so it costs nothing. Hindi is one Gemini translation per lesson, cached for the whole class.
- **🧠 Revise** `/class/CODE/revise` turns the checkpoint questions into flashcards on a Leitner schedule. A right answer waits 1, 3, 7, then 16 days; a wrong one comes back two cards later. Options are shuffled, so you learn the answer and not its position. **✦ Challenge round** asks Gemini for four new, harder questions, validated like the lesson's own.
- **🖨 Handout** `/class/CODE/handout` prints the story, key points, a quiz and an answer key, for students without a phone in class.

Why these two ideas: practice testing and spaced practice are the two study methods rated *high utility* in [Dunlosky et al. (2013)](https://www.psychologicalscience.org/journals/pspi/1529100612453266/), and a [meta-analysis of 272 effect sizes](https://education.wsu.edu/documents/2018/01/rethinking-use-tests.pdf/) found practice tests beat re-studying (Adesope et al., 2017).

<br>

<h1 align="center"><img src="docs/assets/title-backstage.svg" alt="Backstage: how it holds up" width="900"></h1>

### The model's lines are never trusted as-is

Gemini is asked for JSON, and every lesson passes a strict Pydantic schema before anyone sees it: 2 to 6 scenes, 3 to 6 steps in a cycle, every MCQ with exactly 4 options and one answer, chart labels and values of equal length, flowchart edges that point at nodes that exist. Cue cards and challenge questions go through the same kind of check.

```mermaid
flowchart LR
    N[notes] --> G[Gemini]
    G --> V{"schemas.py<br/>valid?"}
    V -- yes --> L[lesson goes live]
    V -- "no, tries left" --> G
    V -- "no, 3rd try" --> E[clear error for the teacher]

    classDef gold fill:#f2b544,stroke:#f2b544,color:#110a0b
    classDef ink fill:#1d1114,stroke:#3b2328,color:#f6eddc
    class L gold
    class N,G,V,E ink
```

**Slider formulas run in the browser, so they are whitelisted.** Only `x`, numbers, arithmetic and a few `Math` functions get through (`is_safe_formula` in [`schemas.py`](backend/app/schemas.py)). `alert(1)` is rejected, and there's a test for it.

**Doubts are answered from the notes, not from the model's memory.** Notes are cut into 120-word chunks with a 30-word overlap and embedded at 768 dimensions. A question pulls the 4 closest chunks by cosine distance (HNSW index), and the answer comes back with those passages attached ([`rag.py`](backend/app/rag.py)).

### Built for a full house, not just my laptop

What breaks first when a whole class shows up, and what I did about each ([full write-up](docs/SYSTEM_DESIGN.md)):

| Problem | What MindStage does |
|---|---|
| The free server sleeps after 15 idle minutes, so the first click waited 30-60 s | A scheduled ping keeps it awake through Indian school hours (07:30-22:30 IST), inside the free 750 hours a month. Every page also wakes it the moment it opens, and says so honestly if it is still waking. |
| Generating a lesson is the one slow call | The notes are embedded while Gemini writes the lesson, in parallel. A lesson made from the same notes (or topic) before is reused from the cache instantly. |
| 40 students tap "explain simpler" on the same scene | One Gemini call. Answers are cached in Postgres by lesson, scene and style, shared by every server instance. Repeated doubts are cached too. |
| The free server restarts mid-class | Nothing is lost: current scene, answers, doubts and "I'm lost" signals all live in Postgres. Sockets reconnect with backoff. |
| 60 students reload the lesson at once | The lesson has an ETag, so a reload is a 304 with no body. |
| A student (or a script) answers the same question 50 times | Only the first answer counts, enforced by a unique constraint, so live charts can't be stuffed. |
| A bot creates thousands of classes | Per-IP and global limits, plus a honeypot field that people never see. |
| Someone floods the live socket | 2 KB message cap, a token bucket per connection (5 messages/s), and a hard cut-off for clients that keep flooding. Max 300 sockets per class. |
| A socket key ends up in server logs | A logging filter blanks `token=` and `key=` out of every access line. |
| 60 students get the same question wrong | A question has only three wrong options, so explaining every mistake costs at most three Gemini calls for the whole class. |
| Someone opens a class that isn't theirs | A class opens only for the account that owns it, or with its key if it was made without an account. |
| A page script steals a session | The long-lived token is in an `HttpOnly`, `SameSite=Strict` cookie. Scripts only see a 15-minute token. |
| The database leaks | Passwords are hashed with scrypt; session tokens, teacher tokens and student keys are stored as SHA-256 hashes, so a leaked table doesn't hand out anyone's access. |

**It runs anywhere without a key.** No `GEMINI_API_KEY` means a clearly labelled demo mode: a built-in lesson, hash embeddings, and rule-based cue cards. That's how CI runs the whole test suite against a real Postgres with pgvector.

<br>

<h1 align="center"><img src="docs/assets/title-map.svg" alt="The map: where to find things" width="900"></h1>

| If you want to see… | Open |
|---|---|
| Every HTTP route and the WebSocket endpoint | [`backend/app/main.py`](backend/app/main.py) |
| Lesson generation, model fallbacks, embeddings, demo mode | [`backend/app/ai.py`](backend/app/ai.py) |
| The lesson schema and its rules | [`backend/app/schemas.py`](backend/app/schemas.py) |
| RAG: chunking, indexing, vector search | [`backend/app/rag.py`](backend/app/rag.py) |
| Live rooms: join, leave, broadcast | [`backend/app/live.py`](backend/app/live.py) |
| Rate limits and the per-socket token bucket | [`backend/app/ratelimit.py`](backend/app/ratelimit.py) |
| Prompter cue cards, challenge round, translations | [`backend/app/ai.py`](backend/app/ai.py) (`cue_card`, `challenge`, `translate`) |
| The learning loop: Leitner replay, weak topics, who needs help | [`backend/app/progress.py`](backend/app/progress.py) |
| Shared AI cache in Postgres | [`backend/app/cache.py`](backend/app/cache.py) |
| Accounts, sessions, moving guest work in | [`backend/app/accounts.py`](backend/app/accounts.py) |
| Token hashing, name cleaning, body cap, security headers | [`backend/app/security.py`](backend/app/security.py) |
| PDF / DOCX / text parsing | [`backend/app/notes.py`](backend/app/notes.py) |
| Tables and migrations | [`backend/app/db.py`](backend/app/db.py), [`backend/alembic/versions/`](backend/alembic/versions) |
| Tests (API, schema rules, WebSocket flow, caching and security) | [`backend/tests/`](backend/tests) |
| Smartboard: topic in, full-screen lesson, ask the board by voice | [`frontend/app/board/page.tsx`](frontend/app/board/page.tsx), [`frontend/app/board/[code]/page.tsx`](frontend/app/board/[code]/page.tsx) |
| The scan-to-join QR encoder (no dependency) | [`frontend/lib/qr.ts`](frontend/lib/qr.ts) |
| Homepage scroll scene | [`frontend/components/ScrollStage.tsx`](frontend/components/ScrollStage.tsx) |
| Teacher console / student view | [`frontend/app/teach/[code]/page.tsx`](frontend/app/teach/[code]/page.tsx), [`frontend/app/class/[code]/page.tsx`](frontend/app/class/[code]/page.tsx) |
| The WebSocket hook both screens use | [`frontend/lib/useLive.ts`](frontend/lib/useLive.ts) |
| Homepage stage animation (three acts) | [`frontend/components/StageShow.tsx`](frontend/components/StageShow.tsx) |
| Prompter card / autopilot | [`frontend/components/CueCard.tsx`](frontend/components/CueCard.tsx), [`frontend/app/teach/[code]/page.tsx`](frontend/app/teach/[code]/page.tsx) |
| Story mode, revision, handout | [`frontend/app/class/[code]/story`](frontend/app/class/[code]/story/page.tsx), [`revise`](frontend/app/class/[code]/revise/page.tsx), [`handout`](frontend/app/class/[code]/handout/page.tsx) |
| My progress / class report | [`frontend/app/me/page.tsx`](frontend/app/me/page.tsx), [`frontend/app/teach/overview/page.tsx`](frontend/app/teach/overview/page.tsx) |
| Leitner schedule / My classes | [`frontend/lib/revise.ts`](frontend/lib/revise.ts), [`frontend/lib/classes.ts`](frontend/lib/classes.ts) |
| How cycles, comparisons, timelines, flowcharts, charts, sliders and key facts are drawn | [`frontend/components/Visual.tsx`](frontend/components/Visual.tsx) |

```
backend/
  app/          routes, AI, RAG, live rooms, schemas, DB models
  alembic/      migrations
  tests/        pytest against a real Postgres + pgvector
frontend/
  app/          /  ·  /board  ·  /board/[code]  ·  /teach  ·  /teach/[code]  ·  /teach/overview  ·  /me  ·  /join  ·  /class/[code] (+ /story, /revise, /handout)
  components/   scene and visual renderers
  lib/          REST client and WebSocket hook
docs/           SYSTEM_DESIGN.md: scaling, caching, security
render.yaml     backend deploy
.github/        CI: pytest, Docker build, Next.js build; keep-warm ping in school hours
```


<h1 align="center"><img src="docs/assets/title-run.svg" alt="Stage door: run it yourself" width="900"></h1>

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


Open `/teach` in one window and `/join` in another (or on your phone) to watch them sync.

**Deploy:** Neon Postgres with pgvector · backend as a Docker service on Render (`render.yaml`, runs `alembic upgrade head` on boot) · frontend on Vercel with `NEXT_PUBLIC_API_URL` pointing at the backend.


<br>

<h1 align="center"><img src="docs/assets/title-why.svg" alt="Why it matters: the reason" width="900"></h1>

A meta-analysis of **225 studies** of undergraduate STEM teaching found students in traditional lectures were **1.5 times more likely to fail** than students in active-learning courses (**34% vs 22%**) ([Freeman et al., *PNAS*, 2014](https://doi.org/10.1073/pnas.1319030111)). MindStage tries to give an ordinary class some of that, without asking the teacher to redesign anything.

**Next:** measure how often RAG answers stay grounded in the notes, and add a department view of weak topics across teachers.

---

<p align="center"><sub><i>Curtain call.</i> Designed and built by <a href="https://github.com/ArslanML-Dev">Arslan Khan</a>.</sub></p>
