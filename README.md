<p align="center">
  <a href="https://mindstage-ai.vercel.app"><img src="docs/assets/banner.jpg" width="100%" alt="MindStage: bring the spark back to class. The logo, an M that is an open book with a flame, beside a school wall chart of the human heart in 3D"></a>
</p>

<p align="center">
  <b><a href="https://mindstage-ai.vercel.app">Open the app</a></b> &nbsp;·&nbsp;
  <a href="https://mindstage-ai.vercel.app/me?sample">Sample progress page</a> &nbsp;·&nbsp;
  <a href="docs/DETAILS.md">Every feature</a> &nbsp;·&nbsp;
  <a href="docs/SYSTEM_DESIGN.md">System design</a> &nbsp;·&nbsp;
  <a href="docs/README.md">All docs</a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">Changelog</a>
</p>

> *“One teacher talks, a board fills up, and we spend the class copying instead of understanding.”*

I sat through that as a student. MindStage is the class I wanted instead, for teachers with one board and a room full of students. The teacher names a topic or brings their notes, and Gemini turns them into a short visual lesson for the classroom board. The pictures are lit 3D models and labelled diagrams, drawn for that lesson: a school class, a college lecture and a professional course each get their own depth.

<h3 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/headings/board-dark.svg">
    <img src="docs/assets/headings/board-light.svg" width="460" alt="On the board">
  </picture>
</h3>

<p align="center"><img src="docs/assets/smartboard.jpg" width="100%" alt="The board: the solar system in 3D with real planet surfaces and named parts, and the explanation in large type on the right with each planet in its colour"></p>

Most classes don't allow phones, so the lesson is sized for the back row. The board reads aloud, and anyone can ask it a question. It answers only from today's notes and shows the lines it used.

- **Bring your own material.** PowerPoint, PDF, Word, Excel, OpenDocument, a web page or a photo of handwriting. Each slide opens as a clean board page with its own words, tables and pictures.
- **Write on anything.** Notes, diagrams and 3D models all take the pen, with free space beside the notes. "Everyone draws" puts the whole class's sheets on one wall.
- **Touch the diagram.** Tap a part to read what the lesson says about it, drag a value and watch the result, or take a model apart. [Explore](https://mindstage-ai.vercel.app/explore) has 14 models, from a heart to the solar system.
- **Learn in your language.** Lessons, questions and handouts come in 11 Indian languages, with the English terms kept beside them. Students can ask by voice too, and the answer comes back in their language.
- **Teach online too.** Students scan a code, and every phone changes scene at the same moment.

<p align="center"><img src="docs/assets/notes.jpg" width="100%" alt="A teacher's PowerPoint slide opened as a board page: heading, points and picture on the left, and a graph drawn by hand in the free space on the right"></p>

<h3 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/headings/after-class-dark.svg">
    <img src="docs/assets/headings/after-class-light.svg" width="460" alt="After class">
  </picture>
</h3>

<p align="center"><img src="docs/assets/phones.webp" width="100%" alt="On a phone: the live class, a student's progress, and the heart in 3D"></p>

Each student gets a short plan built from their own mistakes, and flashcards that come back after 1, 3, 7 and 16 days. The teacher sees which topic is still weak and who needs help. A student who is stuck gets one hint at a time, and the answer only when they ask for it. Accounts are optional.

<h3 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/headings/trust-dark.svg">
    <img src="docs/assets/headings/trust-light.svg" width="460" alt="Checked before class">
  </picture>
</h3>

```mermaid
flowchart LR
    N["Teacher's notes"] --> G["Gemini writes the lesson"]
    G --> V{"Valid lesson?<br/>schemas.py"}
    V -- yes --> L["Lesson goes live"]
    V -- "no, up to 3 tries" --> G
    N --> R["Notes cut up and embedded<br/>pgvector"]
    Q["A student's doubt"] --> R
    R --> A["Answer, with the lines it came from"]
```

- **The model's answer is never trusted as it is.** Every lesson has to pass a strict Pydantic schema before anyone sees it. [`schemas.py`](backend/app/schemas.py)
- **Doubts are answered from the notes.** Each question pulls the four closest passages, and the answer comes back with them attached. [`rag.py`](backend/app/rag.py)
- **It can say no.** If the notes don't cover a question, it tells the student to ask the teacher.
- **A restart doesn't end the class.** The current scene, answers and doubts live in Postgres, not in the server's memory. [`live.py`](backend/app/live.py)

[System design](docs/SYSTEM_DESIGN.md) covers what breaks first when a whole school shows up.

I tested it with 126 questions on three sets of class notes, and a simulated class on a private copy:

| What I measured | Result |
|:--|:--|
| The right passage is among the four it finds (Recall@4) | 97%, against 82% for keyword search |
| How near the top it is (MRR) | 0.90, against 0.74 |
| Right answers | 80 of 84; the other 4 wrongly said the notes don't cover it |
| Made-up answers when the notes have none | 0 of 42 |
| 50 students in one class | Lesson and quiz: no failures. More than half were refused when all 50 asked a doubt within 5 seconds |

[How it was measured, every failure, and 100 students](docs/EVALUATION.md)

<h3 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/headings/did-not-work-dark.svg">
    <img src="docs/assets/headings/did-not-work-light.svg" width="460" alt="What didn't work">
  </picture>
</h3>

- **The newest model first.** It often stalled or was overloaded, while a class waited. New lessons now start with a steadier model and a 45-second limit.
- **One model order for everything.** Short answers in class kept waiting 20 seconds for the first model before the backup replied. They now ask the fastest one first.
- **Letting the free server sleep.** The first click waited 30 to 60 seconds, and the scheduled ping meant to prevent it ran only a few times a day. The server now keeps itself awake in school hours, and the common topics open at once even while it is asleep.
- **Drawing everything in loose dots.** It was pretty, and it made planets look like toys. Models now have real surfaces, light and shadow.

<h3 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/headings/run-it-dark.svg">
    <img src="docs/assets/headings/run-it-light.svg" width="460" alt="Run it">
  </picture>
</h3>

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=mindstage_test -p 5432:5432 pgvector/pgvector:pg16

cd backend && python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt && cp .env.example .env
alembic upgrade head && uvicorn app.main:app --reload      # http://localhost:8000/docs

cd ../frontend && npm install
NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev      # http://localhost:3000
```

It runs without a Gemini key, in a clearly labelled demo mode. Open `/teach` in one window and `/join` in another to watch them sync.

FastAPI, WebSockets, PostgreSQL with pgvector, Gemini, Next.js 16 and Docker. Every push is tested in [CI](.github/workflows/ci.yml). The [code map](docs/DETAILS.md#where-to-find-things) says where everything is.

<details>
<summary>What is in each folder</summary>

| Folder | What is in it |
|:--|:--|
| [`backend/app/`](backend/app) | Routes, lesson writing, answers from the notes, live classes, accounts |
| [`backend/tests/`](backend/tests) | Tests against a real Postgres with pgvector |
| [`backend/alembic/`](backend/alembic) | Database migrations |
| [`frontend/app/`](frontend/app) | One folder per page: board, teach, class, explore, plan, stuck |
| [`frontend/components/`](frontend/components), [`frontend/lib/`](frontend/lib) | Shared parts, and the drawings |
| [`docs/`](docs/README.md) | Features, system design, API and the 3D library |

</details>

<h3 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/headings/limits-dark.svg">
    <img src="docs/assets/headings/limits-light.svg" width="460" alt="What it can't do">
  </picture>
</h3>

The free server holds a class of 50 comfortably. With 100 students, quiz answers take about 5 seconds, and a class can ask at most 40 doubts a minute. My accuracy test is small, on typed notes, and an AI reviewer marked the answers, not a teacher. The schema checks a lesson's shape, not its facts, so a teacher should read it first. Asking by voice works in Chrome and Edge; other browsers can type.

---

<p align="center">
  Designed and built by <a href="https://github.com/ArslanML-Dev">Arslan Khan</a>, with help from AI tools<br>
  <a href="CONTRIBUTING.md">Contributing</a>
</p>
