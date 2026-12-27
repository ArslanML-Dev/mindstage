<h1 align="center">MindStage</h1>

<h3 align="center">Turn any topic into a lesson the whole class can see. <a href="https://mindstage-ai.vercel.app">Open the live app</a></h3>

<p align="center">
  <a href="https://github.com/ArslanML-Dev/mindstage/actions/workflows/ci.yml"><img src="https://github.com/ArslanML-Dev/mindstage/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/FastAPI-1f1628?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI">
  <img src="https://img.shields.io/badge/pgvector-1f1628?style=flat-square&logo=postgresql&logoColor=white" alt="pgvector">
  <img src="https://img.shields.io/badge/Gemini-1f1628?style=flat-square&logo=googlegemini&logoColor=white" alt="Gemini">
  <img src="https://img.shields.io/badge/WebSockets-1f1628?style=flat-square&logo=socketdotio&logoColor=white" alt="WebSockets">
  <img src="https://img.shields.io/badge/Next.js_16-1f1628?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16">
</p>

<p align="center"><img src="docs/assets/home.jpg" alt="The MindStage home page: a leaf, the sun, water and gases drawn in coloured grains beside the words Turn any topic into a lesson the whole class can see" width="900"></p>

> *“One teacher talks, a board fills up, and we spend the class copying instead of understanding.”*
>
> I sat through that as a student. **MindStage is the class I wanted instead.** The teacher names a topic or brings their notes, and Gemini turns them into a short visual lesson for the classroom board. No phones needed. For online classes, students scan a code and follow on their own screens.

## One idea runs through everything

**What isn't understood yet is scattered. What is understood is sharp.** Every picture is made of thousands of coloured grains. They settle into a diagram while the lesson is explained, and the same picture stays with the topic afterwards: blurred on a student's progress page while they still get it wrong, sharp once they know it. In a teacher's report, the fuzziest topic is the one to teach again.

A word in the text has the colour of the part it names. Tap either one and that part comes forward while the rest fades.

## Every student can follow the lesson

In their own language, from what they already know, with or without internet.

| What gets in the way | What MindStage does |
|---|---|
| Lessons in a language the student doesn't speak at home. A [review of 45 studies](https://doi.org/10.1002/cl2.1351) found better reading comprehension and writing when children were taught in their own | Lessons, questions, story and handout in 11 Indian languages, with the English terms kept beside the words |
| Missing basics. In a [study of Delhi government school students](https://www.nber.org/papers/w22923), class 9 was about four and a half years behind in maths | **Check the basics first**: three questions before a lesson, and whatever the class misses can be taught first. **Stuck** offers the step before the question |
| No internet. [67.4% of schools in India](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/aug/doc2026817960201.pdf) have it | A lesson opened once stays on the device, and revision answers wait until the connection is back |
| AI that gives the answer away. In a [trial with nearly 1,000 students](https://doi.org/10.1073/pnas.2422633122), a plain chatbot led to 17% lower exam marks; hints mostly removed the harm | **Stuck** gives one hint at a time |

## What the AI does

| | |
|---|---|
| **Writes the lesson** | From a topic, pasted notes, a PDF, a Word file or a photo of handwriting. It's told never to invent numbers, so unsure facts become key points, not charts. |
| **Draws each idea** | It picks what fits: a labelled drawing made for that lesson, a formula you can drag, a loop, a comparison, a sequence, a flowchart, a chart or key points. |
| **Answers the class** | Anyone can ask the board out loud. It answers only from today's notes and shows the lines it used. |
| **Prepares the teacher** | For each idea: what to say, what to ask, and the mistake to expect. |
| **Explains a mistake** | Why that exact wrong answer is wrong, with a new question on the same idea. |
| **Speaks** | The board reads aloud, and any lesson can be read, printed or played as a story in 12 languages: English and 11 Indian ones. |

## Before and between classes

- **Explore** `/explore` has 14 things from school in 3D: a heart, a cell, the solar system, DNA, the Earth, an atom and more. Turn them, open them, change one thing and see what follows, hear each part explained in English or Hindi, then find the parts from memory. They are built from code, so they also work without internet. [How it works](docs/MODELS.md).
- **Plan a chapter** `/plan` splits a chapter into periods with steps, homework and dates. Any period can be taught another way, moved, ticked off, added to a calendar or opened as a lesson.
- **Several classes in one room** `/plan/room` gives a teacher with 2 to 4 classes one plan: what each class does, minute by minute, and which class the teacher sits with.
- **Check reading and numbers** `/reading` finds what each child can read or work out in about two minutes, using the steps of the [ASER survey](https://asercentre.org/wp-content/uploads/2022/12/ASER-2024-assessment-tasks.pdf), then groups the class and gives each group something to do. The texts are in the app in 12 languages, so it works without internet. No names are asked for, and the counts stay on the device.
- **Use it for real** ends every lesson with three jobs that use the topic and one task to do with what is at home or in the classroom.
- **I'm stuck** `/stuck` takes a typed, spoken or photographed question and gives one hint at a time, the answer only when asked for, and then a new question on the same idea.
- **Search** (`/`) finds a model, one part of it, a page or a class.

## On the classroom board

<p align="center"><img src="docs/assets/smartboard.jpg" alt="The board at 1920 by 1080: a labelled leaf drawn in grains on the left, the explanation in large type on the right with each part's name in its colour" width="900"></p>

**Most classes don't allow phones, so the main mode is the board.** The teacher types a topic at `/board` and gets a lesson sized for the back row:

- **← →** or a presentation clicker moves on. **F** is full screen.
- **Listen** reads the idea aloud. **Point** gives a pointer the back row can see.
- **Ask** takes a question out loud (Chrome and Edge listen; any browser can type it) and answers from the notes, with its sources.
- **Notes** build up as the lesson goes and print as a handout. **Join code** shows a QR code for students following from home.

## The whiteboard

**Every picture is a whiteboard.** Press **D** on the board, or **Draw** on the teacher's page:

- Pen, highlighter, words, shapes, eraser, undo, six colours and blank pages. Works with a finger, a pen or a mouse.
- Every student sees each mark appear on their own phone, on the same spot of the picture, and it stays with the lesson. If the connection drops, marks are kept and sent when it's back.
- **Everyone draws** (**E**) gives the class one thing to draw. All the sheets fill in on one wall, and the teacher can put one up for everyone, without a name.
- A student can **draw an idea from memory**, bring the real picture back under their ink, and ask Gemini what they got and what is missing.
- **Can you name the parts?** turns the labels into question marks. **Class** has a timer, random groups and a fair random pick, by name or roll number.
- **In 3D** (**3**) opens the model that belongs to the lesson, over the lesson.

## In a live class

<p align="center"><img src="docs/assets/teacher.jpg" alt="The teacher's screen: the lesson, how many students are lost, what to say next and the answers coming in" width="900"></p>

For online classes and labs where devices are allowed. Students **scan the QR code** (or type the six-letter code) and enter only their name. The teacher presses **Next**, or lets the lesson move on by itself, and every phone changes at the same moment. It waits when a quarter of the class taps “I'm lost”. Answers arrive as live bars, and questions arrive with their answers already written from the notes.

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

## After class

<p align="center"><img src="docs/assets/phones.jpg" alt="On a phone: the live class, a student's progress, and revision" width="900"></p>

**The learning loop.** In a live class, every checkpoint answer goes somewhere afterwards:

- **Progress** `/me` gives each student a short plan built from *their own* mistakes: what they got wrong, parts they marked "I'm lost", and cards due for a refresh. Every topic is its picture from class, which sharpens as it sticks. After a miss, **Why was mine wrong?** asks Gemini to explain that exact wrong option and write a new question on the same idea. [See a sample](https://mindstage-ai.vercel.app/me?sample).
- **Class report** `/teach/overview` lines up weak topics across all of a teacher's classes, says who needs help and why, and shows what revision has fixed. One tap puts the weakest topic back on the board. [See a sample](https://mindstage-ai.vercel.app/teach/overview?sample).
- **Accounts are optional.** Teachers and students can sign in to open their work on any device; without an account, a student is a random key in their own browser and the server keeps only its hash. Either way they can delete their progress. The numbers in both pages are counted from answers, never guessed by AI.

Every lesson also keeps three pages open after class:

- **Story** `/class/CODE/story` plays the lesson by itself with a narrator, at the student's speed. The voice is the browser's own speech engine, so it costs nothing. Other languages are one Gemini call per lesson, then shared by the whole class.
- **Revise** `/class/CODE/revise` turns the checkpoint questions into flashcards on a Leitner schedule. A right answer waits 1, 3, 7, then 16 days; a wrong one comes back two cards later. Options are shuffled, so you learn the answer and not its position. **Give me harder questions** asks Gemini for four new, harder questions, validated like the lesson's own.
- **Handout** `/class/CODE/handout` prints the story, key points, a quiz and an answer key, for students without a phone in class.

Why these two ideas: practice testing and spaced practice are the two study methods rated *high utility* in [Dunlosky et al. (2013)](https://www.psychologicalscience.org/journals/pspi/1529100612453266/), and a [meta-analysis of 272 effect sizes](https://education.wsu.edu/documents/2018/01/rethinking-use-tests.pdf/) found practice tests beat re-studying (Adesope et al., 2017).

## How it holds up

### The model's answer is never trusted as it is

Gemini is asked for JSON, and every lesson passes a strict Pydantic schema before anyone sees it: 2 to 6 scenes, 3 to 6 steps in a cycle, every MCQ with exactly 4 options and one answer, chart labels and values of equal length, drawings with 2 to 8 named parts that stay on the sheet, flowchart edges that point at nodes that exist. Teacher notes and harder questions go through the same kind of check.

```mermaid
flowchart LR
    N[notes] --> G[Gemini]
    G --> V{"schemas.py<br/>valid?"}
    V -- yes --> L[lesson goes live]
    V -- "no, tries left" --> G
    V -- "no, 3rd try" --> E[clear error for the teacher]

    classDef live fill:#c4145c,stroke:#c4145c,color:#ffffff
    classDef ink fill:#1f1628,stroke:#3a3244,color:#f5f1f8
    class L live
    class N,G,V,E ink
```

**Slider formulas run in the browser, so they are whitelisted.** Only `x`, numbers, arithmetic and a few `Math` functions get through (`is_safe_formula` in [`schemas.py`](backend/app/schemas.py)). `alert(1)` is rejected, and there's a test for it.

**Doubts are answered from the notes, not from the model's memory.** Notes are cut into 120-word chunks with a 30-word overlap and embedded at 768 dimensions. A question pulls the 4 closest chunks by cosine distance (HNSW index), and the answer comes back with those passages attached ([`rag.py`](backend/app/rag.py)).

### Built for a whole school, not just my laptop

What breaks first when a whole class shows up, and what I did about each ([full write-up](docs/SYSTEM_DESIGN.md)):

| Problem | What MindStage does |
|---|---|
| The free server sleeps after 15 idle minutes, so the first click waited 30-60 s | A scheduled ping keeps it awake through Indian school hours (07:30-22:30 IST), inside the free 750 hours a month. Every page also wakes it the moment it opens, and says so honestly if it is still waking. |
| Generating a lesson is the one slow call | The notes are embedded while Gemini writes the lesson, in parallel. A lesson made from the same notes (or topic) before is reused from the cache instantly. |
| 40 students tap "explain simpler" on the same idea | One Gemini call. Answers are cached in Postgres by lesson, scene and style, shared by every server instance. Repeated doubts are cached too. |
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

**It runs anywhere without a key.** No `GEMINI_API_KEY` means a clearly labelled demo mode: a built-in lesson, hash embeddings, and rule-based teacher notes. That's how CI runs the whole test suite against a real Postgres with pgvector.

## Where to find things

| If you want to see… | Open |
|---|---|
| Every HTTP route and the WebSocket endpoint | [`backend/app/main.py`](backend/app/main.py) |
| Lesson generation, model fallbacks, embeddings, demo mode | [`backend/app/ai.py`](backend/app/ai.py) |
| The lesson schema and its rules | [`backend/app/schemas.py`](backend/app/schemas.py) |
| RAG: chunking, indexing, vector search | [`backend/app/rag.py`](backend/app/rag.py) |
| Live rooms: join, leave, broadcast | [`backend/app/live.py`](backend/app/live.py) |
| Rate limits and the per-socket token bucket | [`backend/app/ratelimit.py`](backend/app/ratelimit.py) |
| Teacher notes, harder questions, translations | [`backend/app/ai.py`](backend/app/ai.py) (`cue_card`, `challenge`), [`backend/app/languages.py`](backend/app/languages.py) |
| The learning loop: spaced questions, weak topics, who needs help | [`backend/app/progress.py`](backend/app/progress.py) |
| Shared AI cache in Postgres | [`backend/app/cache.py`](backend/app/cache.py) |
| Accounts, sessions, moving guest work in | [`backend/app/accounts.py`](backend/app/accounts.py) |
| Token hashing, name cleaning, body cap, security headers | [`backend/app/security.py`](backend/app/security.py) |
| PDF / DOCX / text parsing | [`backend/app/notes.py`](backend/app/notes.py) |
| Tables and migrations | [`backend/app/db.py`](backend/app/db.py), [`backend/alembic/versions/`](backend/alembic/versions) |
| Tests (API, schema rules, WebSocket flow, caching and security) | [`backend/tests/`](backend/tests) |
| Classroom board: topic in, full-screen lesson, ask the board by voice | [`frontend/app/board/page.tsx`](frontend/app/board/page.tsx), [`frontend/app/board/[code]/page.tsx`](frontend/app/board/[code]/page.tsx) |
| The scan-to-join QR encoder (no dependency) | [`frontend/lib/qr.ts`](frontend/lib/qr.ts) |
| The grains: how a drawing scatters and settles | [`frontend/lib/grains.ts`](frontend/lib/grains.ts), [`frontend/components/GrainView.tsx`](frontend/components/GrainView.tsx) |
| Teacher console / student view | [`frontend/app/teach/[code]/page.tsx`](frontend/app/teach/[code]/page.tsx), [`frontend/app/class/[code]/page.tsx`](frontend/app/class/[code]/page.tsx) |
| The WebSocket hook both screens use | [`frontend/lib/useLive.ts`](frontend/lib/useLive.ts) |
| Library drawings, and turning lesson JSON into one | [`frontend/lib/figures.ts`](frontend/lib/figures.ts), [`frontend/lib/visualFigure.ts`](frontend/lib/visualFigure.ts) |
| Teacher notes / moving on by itself | [`frontend/components/CueCard.tsx`](frontend/components/CueCard.tsx), [`frontend/app/teach/[code]/page.tsx`](frontend/app/teach/[code]/page.tsx) |
| Story mode, revision, handout | [`frontend/app/class/[code]/story`](frontend/app/class/[code]/story/page.tsx), [`revise`](frontend/app/class/[code]/revise/page.tsx), [`handout`](frontend/app/class/[code]/handout/page.tsx) |
| My progress / class report | [`frontend/app/me/page.tsx`](frontend/app/me/page.tsx), [`frontend/app/teach/overview/page.tsx`](frontend/app/teach/overview/page.tsx) |
| Leitner schedule / My classes | [`frontend/lib/revise.ts`](frontend/lib/revise.ts), [`frontend/lib/classes.ts`](frontend/lib/classes.ts) |
| How drawings, cycles, comparisons, timelines, flowcharts, charts, sliders and key facts are drawn | [`frontend/components/Visual.tsx`](frontend/components/Visual.tsx) |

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


## Run it yourself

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

A meta-analysis of **225 studies** of undergraduate STEM teaching found students in traditional lectures were **1.5 times more likely to fail** than students in active-learning courses (**34% vs 22%**) ([Freeman et al., *PNAS*, 2014](https://doi.org/10.1073/pnas.1319030111)). MindStage tries to give an ordinary class some of that, without asking the teacher to redesign anything.

**Next:** measure how often RAG answers stay grounded in the notes, and add a department view of weak topics across teachers.

---

<p align="center"><sub>Designed and built by <a href="https://github.com/ArslanML-Dev">Arslan Khan</a>.</sub></p>
