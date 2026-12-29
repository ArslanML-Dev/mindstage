# MindStage: notes for Claude Code

AI classroom: a teacher's notes become a live lesson (Gemini), students follow over WebSockets, doubts are answered by RAG over the notes (pgvector).

## Stack
- `backend/`: Python 3.12, FastAPI, WebSockets, Pydantic v2, SQLAlchemy 2, Alembic, Postgres + pgvector, google-genai.
- `frontend/`: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4.
- Deploy: backend Docker on Render (`render.yaml`), DB on Neon, frontend on Vercel. CI: `.github/workflows/ci.yml`.

## Key files
- `backend/app/main.py` routes · `ai.py` Gemini lesson + embeddings · `rag.py` vector search · `live.py` WebSocket rooms · `schemas.py` lesson validation · `notes.py` PDF/DOCX/text parsing · `progress.py` learning loop (Leitner replay, weak topics, who needs help) · `whiteboard.py` ink, blank pages, "everyone draws" tasks and the AI drawing check · `sheets.py` the teacher's own notes as whiteboard pages (their words, never reworded; ink page `n1`..; students get a page once it was shown; `frontend/lib/pdfPages.ts` draws PDF pages with charts in the browser, loading pdf.js only then) · `accounts.py` sign-up, sessions, ownership, claiming guest work · `twostep.py` optional two-step sign-in (authenticator codes, backup codes) · `vault.py` encrypted fields · `audit.py` tamper-evident account log · `marks.py` what each student did in a lesson and the teacher's mark (suggested by one fixed rule, never by AI; a student sees only a saved mark) · `study.py` hints for a stuck student and chapter plans (`/api/study/*`, nothing stored about who asked) and the basics under a topic · `school.py` one plan for several classes in a room, jobs and a real task for a topic (same rules as `study.py`) · `languages.py` a lesson's words in 11 Indian languages (pictures and right answers never change; `Lang` is also in `frontend/lib/language.ts`) · `hear.py` speech to text for browsers without it (`frontend/lib/{listen,record}.ts`) · `cache.py` shared AI cache (`turn` = one AI call however many ask at once) · `pools.py` separate threads for AI work (put `@pools.slow` on a route that waits for the AI) · `observe.py` JSON logs, p95 per route, optional tracing · `housekeeping.py` clears expired rows · `security.py` token hashing, headers, body cap · `ratelimit.py` limits + socket token bucket.
- `backend/alembic/` migrations · `backend/tests/` pytest (needs a real Postgres with pgvector).
- `frontend/app/explore` 3D library (`lib/{solid,shapes,models}.ts`, see `docs/MODELS.md`) · `app/plan` chapter plan (kept in the browser, `lib/plan.ts`) · `app/plan/room` one period for 2 to 4 classes together · `app/reading` + `lib/reading.ts` the two-minute reading and numbers check (counts only, never names, never sent) · `components/AtWork.tsx` "Use it for real" after a lesson · `app/stuck` one hint at a time · `components/SceneHead.tsx` the wall at the top of the working pages · `components/{Toasts,HoldButton,Glide,Menu,ProgressButton,LiquidHeart,FieldError}.tsx` shared controls (use `toast(text, { undo })` for anything that can be taken back, `HoldButton` for what can't) · `components/{Search,Tour,Everywhere}.tsx` Ctrl+K palette, four-step tour, visit count and button tips · `lib/{visits,draft,formula}.ts` page counts for PostHog (addresses only, never names, codes or typed text), unsent forms kept for the tab, slider formula reader · `next.config.ts` Content-Security-Policy (add any new host there) · `lib/keep.ts` lessons kept on the device · `lib/later.ts` revision answers waiting for internet · `lib/language.ts` + `components/LanguagePicker.tsx` (show `useSaid().lesson`, but use the original for ids, pictures and models) · `components/Basics.tsx` the check before a lesson · `public/sw.js` offline use (raise its version when its lists change).
- `frontend/app/board` classroom board (main mode: topic in, full-screen lesson); `frontend/app/{teach,class,join}` online live class; `frontend/app/me` student plan and progress; `frontend/app/teach/overview` report across classes; `frontend/app/teach/[code]/marks` each student's work and marks; `class/[code]/{story,revise,handout}` self-paced pages · `frontend/app/{signin,account,privacy}` accounts · `frontend/lib/account.ts` tokens and signed-in state (`/api/auth/*` is proxied by `next.config.ts` so the cookie is first-party) · `frontend/lib/api.ts` REST client · `frontend/lib/useLive.ts` WebSocket hook · `frontend/lib/qr.ts` QR encoder · `frontend/lib/{grains,figures,visualFigure}.ts` the drawings · `frontend/lib/{ink,useInk,useDrawTask}.ts` and `frontend/components/{Sheet,InkCanvas,Whiteboard,ClassDraws}.tsx` the whiteboard · `components/NotePage.tsx` a page of the notes · `upto` in `Visual`/`GrainView` builds a picture part by part (a new picture type needs `stepsOf` in `visualFigure.ts`) (every sheet is 1200 x 900 units, so ink lands on the same spot on every screen) · `frontend/components/` lesson and picture renderers.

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
- A POST the browser may retry takes an `Idempotency-Key` (see `create_classroom`).
- Keep live state in Postgres, not process memory (see `docs/SYSTEM_DESIGN.md`). Per-IP limits must allow a whole school on one IP.
- Lesson JSON must still pass `schemas.py` validation; don't loosen it to make a test pass.
- Run `pytest -q` (backend) or `npm run build` (frontend) before saying a change works.
- Call `release(db)` before waiting on Gemini, so no database connection is held (`cache.get` and `rag.search` already do). In sockets, run database work with `run_in_threadpool`.
- A lesson may still be growing (`writing: true`): scenes are only ever added at the end, never changed.
- Import `Spinner` from `components/Spinner`, and load 3D viewers on lesson pages with `next/dynamic`.
- Accounts are optional: starting and joining a class must keep working without one. Check permission with `require_teacher` / `require_student`, never by role.
- Visual identity: a real classroom. The top of a page is a painted wall (`.painted`: limewash, sun through a barred window that moves with the hour, `.dado` with its oxide line), with a printed science chart (`components/Chart.tsx`, `.chart`) that is alive: the model turns and the lines to its parts turn with it. Charts carry the colour (one paper per subject, `SUBJECTS[..].paper`), everything else stays plain. Teal (`main`, chalk yellow in the dark) is only for actions; oxide red only for the dado line and the open tab; `--g-*` pigments only for parts of a drawing, `--t-*` for their names in text. `.paper` keeps the light set, so a chart stays paper at night. The logo is an M that is an open book with a flame where its pages meet (`components/Mark.tsx`, colours `--sign` and `--flame`, used nowhere else); the tagline is "Bring the spark back to class". Grains stay: what isn't understood is scattered, what is understood is sharp. Headings: Anek (`font-sign`, narrow and heavy); reading text: Atkinson Hyperlegible Next. Corners 4 to 8px. Tokens and shared classes (`btn`, `btn-2`, `chip`, `field`, `link`, `lead`, `big`, `idea`) are in `globals.css`; design light and dark both. Motion: `--out` for answers to a tap, `--across` for things that travel, under 300ms, nothing animated from the keyboard, always a reduced-motion version. No theatre words, emoji icons, "by Gemini" labels, glows, glass or stacks of rounded cards.
- A new picture type needs: `schemas.py` + the prompt in `ai.py` (bump `ENGINE_VERSION`), the type in `lib/api.ts`, `lib/visualFigure.ts` and `components/Visual.tsx`. Old lessons must still render.
- The dark look with pink buttons, before the classroom wall, is commit `44dad0f`.
- Next.js 16 differs from older versions: check `frontend/node_modules/next/dist/docs/` before using an unfamiliar API.
