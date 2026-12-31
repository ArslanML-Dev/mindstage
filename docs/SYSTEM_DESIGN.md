# MindStage system design

How MindStage holds up when a real school uses it, on free tiers (Render web service, Neon Postgres, Vercel), and what changes when it outgrows them.

## Request paths

```mermaid
flowchart LR
    B[Browser<br/>Next.js on Vercel] -- REST --> API[FastAPI<br/>Render]
    B -- WebSocket /ws/CODE --> API
    API --> PG[(Neon Postgres<br/>pgvector)]
    API -. only on cache miss .-> G[Gemini]
    B -. narration .-> TTS[Browser speech engine]
```

| Path | Cost per request | Why |
|---|---|---|
| Live scene change, answer, "I'm lost" | 1 to 3 small queries + fan-out to sockets | No AI in the live loop, so 60 students stay real-time |
| Reload the lesson | 1 query, usually a 304 | ETag on `GET /lesson` |
| "Explain simpler" | 1 cache lookup; Gemini only on the first miss per lesson, scene and style | `ai_cache` table, 7-day TTL |
| Repeated doubt | 1 cache lookup + log row | Question is normalised (case, punctuation, spaces) before hashing |
| Story read aloud | 0 | The words are already on the page; the browser speaks them |
| Lesson in another language | 1 Gemini call per lesson and language, then cached | Shared by everyone. Refused unless every scene, question and right answer is still in its place |
| Doubt or explanation in another language | As in English, cached per language | One language never gets another's answer |
| Speaking instead of typing | 0 where the browser can listen; otherwise 1 Gemini call | At most 20 seconds of sound, not kept, with limits per address and for the whole server |
| Basics before a topic | 1 Gemini call per topic, level and language, then cached | |

## Where state lives

The API process keeps only open WebSockets. Everything else is in Postgres:

- `classrooms.current_scene`: a reconnecting student lands on the right scene.
- `answers`: unique on (lesson, student, scene, question), so only the first answer counts and live charts can't be stuffed. Indexed on (lesson, scene, question) for the live stats query.
- `lessons`: a class keeps every lesson it was taught; the newest is the live one. Older lessons stay so students can still revise them.
- `reviews`: one row per revision answer, only ever added.
- `lost_signals`: unique on (lesson, scene, student). Survives restarts and feeds the after-class insights.
- `ink_pages`: the teacher's strokes, one row per lesson and page. A change arrives over HTTP as strokes added and removed (so it can be retried safely), is saved, then goes to the class over the socket. A sheet is 1200 x 900 units on every screen.
- `draw_tasks`, `sketches`: "everyone draws"; one sheet per student and task. Only the teacher can read them all.
- `ai_cache`: SHA-256 key to JSON value. Shared by every instance.

## The learning loop

`backend/app/progress.py` turns answers into a student's plan (`GET /api/me`) and a teacher's report (`POST /api/overview`).

- **A log, not a score.** Class answers and revision answers are stored as attempts. Boxes, due dates and accuracy are worked out by replaying them, so changing a rule needs no data migration and no stored score can drift.
- **The rule.** Right first time goes to box 1; right when due moves up a box (1, 3, 7, 16 days); right too early changes nothing, so cramming doesn't count; wrong goes back to box 0. A right answer on a scene marked "I'm lost" still starts in box 0.
- **Small numbers.** Rankings use (right + 1) / (total + 2), so 0 of 1 doesn't outrank 5 of 30. Nothing is said about a topic or student with fewer than three signals. An "I'm lost" tap counts as one miss.
- **Across classes.** The same notes give the same cached lesson, so 9A and 9B share scene titles and their topics line up. Lessons made from different notes do not merge.
- **Cost.** The report reads at most 60 lessons in a fixed number of queries, however many classes there are. No AI is involved. AI only explains a mistake when a student asks (`/coach`), cached per wrong option.
- **Identity.** A signed-in student is their account (`user:<id>`). Without one, a student is a random 100-bit key kept in the browser, one per name because devices are shared. The server stores its SHA-256 hash. "Delete my progress" removes revision history and renames class answers under a fresh random id per class, so class totals stay true.

## Accounts and permissions

An account is optional. Guests can still start a class or join one, because a student with a code in their hand shouldn't meet a sign-up form.

```mermaid
sequenceDiagram
    participant B as Browser
    participant V as Site (Vercel)
    participant A as API (Render)
    B->>V: POST /api/auth/login
    V->>A: forwarded
    A-->>B: HttpOnly cookie (30 days) + access token (15 min)
    B->>A: every other call, Authorization: Bearer
    B->>A: /ws/CODE with access_token
    B->>V: POST /api/auth/refresh (cookie) when the token is old
```

- **Why two tokens.** The site and the API are on different domains, so a cookie set by the API is a third-party cookie, which Safari and Firefox block. Only `/api/auth/*` goes through the site, so its cookie is first-party. Lesson uploads and long AI calls still go straight to the API, and carry no cookie, so another site can't forge them.
- **Why rows instead of JWTs.** Both tokens are random and looked up by hash. Signing out, changing a password or deleting an account works at once, and there is no signing key to leak.
- **Who may do what.** Permission follows ownership. `require_teacher` allows the account in `classrooms.owner_id`, or the holder of the class key for a class made without an account. The role (teacher or student) only decides which page opens first.
- **Moving guest work in.** `POST /api/account/claim` takes the private keys from this browser. A claimed class gets a new random key and claimed progress moves to `user:<id>`, so the old keys open nothing. If the same question was answered before and after signing in, the first answer counts.
- **Forgotten passwords.** No email is sent, so sign-up shows a one-time recovery code. Using it signs out every browser and gives a new code.
- **An expired token is an error, never a guest.** Otherwise a student's answers would quietly be saved to nobody.

## Scaling out

One free Render instance holds a few hundred sockets comfortably; each class is capped at 300 sockets per instance. Past that:

1. **More API instances.** REST is already stateless. Sockets in one class must see each other's messages, so either route by class code (sticky sessions on the `/ws/{code}` path), or replace `LiveHub._send` fan-out with Redis pub/sub on a channel per class code. Nothing else changes, because no other state is in memory.
2. **Rate limits.** `ratelimit.py` keeps a sliding window per instance, so N instances allow N times the limit. Moving the deque to Redis `INCR` + `EXPIRE` makes it global.
3. **Database.** Use Neon's pooled connection string; each instance opens at most 15 connections (`pool_size=5, max_overflow=10`). Vector search uses an HNSW index and is always filtered to one class.
4. **Cold starts.** The free Render service sleeps after 15 idle minutes and takes 30-60 s to wake; on 16 Dec 2026 the logs showed exactly that before a class was created. What was done:
   - The server calls its own public address every 10 minutes from 08:00 to 20:30 IST, and for 45 minutes after the last visit at other hours (`awake.py`). That is about 400 instance-hours a month, leaving room for the workspace's other free service inside Render's 750. A GitHub schedule did this job before, but GitHub ran it only 2 or 3 times a day. Vercel wakes the server once each morning (`frontend/app/wake`), and `keep-warm.yml` stays as a second way in.
   - Starting is one Python process, not two: Alembic runs only when a migration is missing (`start.py`), and the large AI library loads after the first requests are through.
   - Eight common topics have lessons written in advance, in the site itself (`frontend/public/ready`) and in the server (`ready.py`). The board opens at once, and the class is made behind it (`lib/ready.ts`).
   - Every page pings the API as it opens (`ServerStatus`), retries GETs with backoff and says honestly when the server is still waking.
   - A lesson is streamed. The board opens once two scenes are valid (`early` on `POST /lesson`), and the rest is added to the same lesson row, so answers already given still count. `lessons.writing_until` marks it as unfinished and expires by itself. If a model says nothing for a few seconds the next is asked too, and a model that stalled goes last for 10 minutes (`generate_lesson` in `ai.py`).
   - No database connection is held while waiting on the AI (`release` in `db.py`): the pool is 15 for the whole server.
   - Lesson generation, the one slow call, embeds the notes in parallel with writing the lesson, and reuses a cached lesson for identical notes or topics (`build_lesson` in `main.py`, keyed by `ai.ENGINE_VERSION` so a prompt change invalidates it).

## When things go wrong

| Problem | What happens | Where |
|---|---|---|
| A whole class asks the AI at once | AI work has its own threads (8 for lessons, 24 for answers), so quiz answers and scene changes never wait behind it. Past 120 waiting, new ones get a 503 with `Retry-After` | `pools.py` |
| Forty students tap the same button | One of them asks the AI, the rest wait for that answer | `cache.turn` |
| Gemini is down | The next model is tried; after three failures in a row, callers hear so at once for 20 seconds | `ai._call` |
| An answer is lost on the way back | The browser retries with the same `Idempotency-Key`: no second class, no double-counted revision | `main.py`, migration `0008` |
| A query runs away | Postgres stops it after 30 seconds | migration `0008` |
| A new version is deployed | Open lessons get up to 15 seconds to finish, sockets are closed and reconnect by themselves | `main.lifespan`, `Dockerfile` |
| Something is slow or broken | JSON log per request with an id that is also in `X-Request-ID`; p50 and p95 per route every 5 minutes; `uptime.yml` checks site, API and database and GitHub emails a failure | `observe.py` |

Set `OTEL_EXPORTER_OTLP_ENDPOINT` (and `OTEL_EXPORTER_OTLP_HEADERS`) to send traces of requests, SQL and Gemini calls to any OpenTelemetry service.

**Load test, 26 Dec 2026** (`backend/scripts/loadtest.py`, 4 cores, demo mode, tracing on): 60 students in one class, all answering while the lesson was loaded 180 times and "explain simpler" tapped 40 times in the same second. No errors; answers p95 448 ms, joining p95 160 ms, loading the lesson p95 1.5 s. A slower and more realistic test, on a server as small as the live one, is in [Evaluation](EVALUATION.md).

## Smartboard mode and joining

The main mode needs no student devices: `/board` creates a class and its lesson in one step (from a topic, notes or a file) and `/board/[code]` presents it. When the lesson came from a bare topic, its own summary and stories are indexed as the class notes, so "ask the board" still answers from something the class has seen. The presenter connects as the teacher, so any students who joined online follow the same scene. Joining online is a scan: the QR code encodes `/class/CODE`, drawn by a small dependency-free encoder in `frontend/lib/qr.ts` whose output was checked by decoding it with OpenCV for versions 1, 4, 7 and 10.

## Security

| Threat | Control | Where |
|---|---|---|
| Stolen database dump gives access | Teacher tokens and student keys stored as SHA-256 hashes; compared in constant time | `security.py`, migration `0002` |
| Stolen password database | Argon2id (19 MB, 2 passes) with a salt per password; passwords from before it (scrypt) are upgraded at the next sign-in. At most two hashes at a time so live classes keep their CPU | `accounts.py` |
| Stolen database shows two-step secrets | AES-256-GCM with `FIELD_KEY`, which is only in the server's settings | `vault.py` |
| Copied sign-in cookie | The token changes at every refresh. An old one shown again after a minute ends the whole session, unless the new one never reached the browser | `accounts.py`, migration `0007` |
| Someone else is signed in | The account page lists every device and the last 20 events, and signs out any one of them | `accounts.py` |
| Changing the record of what happened | Audit rows are chained by hash (HMAC with `FIELD_KEY`), and database triggers refuse edits. Check with `python -m app.audit` | `audit.py` |
| Page script steals a session | The 30-day token is in an HttpOnly cookie; scripts only ever see a 15-minute token | `accounts.py`, `lib/account.ts` |
| Another site uses the session | `SameSite=Strict`, `__Host-` prefix, and `Sec-Fetch-Site` checked on every `/api/auth` call | `accounts.py` |
| Password guessing | 10 tries per account in 15 minutes, limits per IP and for the server; same answer and same work for an unknown email | `accounts.py`, `ratelimit.py` |
| Student poses as a classmate | A signed-in student's name comes from the account, not from the request | `main.py` |
| Bot creates classes | Honeypot field, 10 per minute per IP, 120 per minute overall | `main.py`, `ratelimit.py` |
| Gemini quota burned | Per-class limits on lesson, ask, explain, insights, translations, coach; caching | `ratelimit.py`, `cache.py` |
| Student claims progress they did not earn | The server marks every revision answer; early repeats do not move a card | `main.py`, `progress.py` |
| Teacher opens someone else's class report | Only the owning account, or the key of a class made without one | `main.py` |
| Socket flooding | 2 KB message cap, token bucket (5/s, burst 20), disconnect after 50 dropped messages, 300 sockets per class, 240 new sockets per minute per IP | `main.py`, `ratelimit.py`, `live.py` |
| Cross-site calls and socket hijack | Only the origins in `ALLOWED_ORIGINS` may call the API or open a socket | `main.py`, `config.py` |
| Huge or disguised uploads | 11 MB request cap, counted as it arrives when no length is given; files read up to 10 MB; the first bytes must fit the file name; an Office file may unpack to at most 60 MB, and one that declares XML entities is refused. The browser shrinks the pictures in a large deck before sending it | `security.py`, `notes.py`, `office.py`, `lib/office.ts` |
| Script injection via names | Control characters and `< >` stripped, 40-character cap; React escapes output | `security.py` |
| LLM output running in the browser | Lesson JSON validated by Pydantic; slider formulas whitelisted, then read by a small parser and never run as code | `schemas.py`, `lib/formula.ts` |
| Scripts or data sent to other sites | Content-Security-Policy: only this site, the API and PostHog | `next.config.ts` |
| Clickjacking, MIME sniffing | `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` on API and site; HSTS on the site | `security.py`, `next.config.ts` |
| Secrets in the repo | Keys only in Render/Vercel env vars; `.env` blocked from git and from Claude reads | `.gitignore`, `.claude/settings.json` |

**Client IP.** Behind Render's proxy the client IP is taken from `CF-Connecting-IP`, else the last `X-Forwarded-For` hop. Per-IP limits stay generous because a whole school can share one public IP; class actions are limited per class code instead.

**Known limits.** Emails are not verified, because no email is sent. Sign-up says when an email already has an account. Rate limits are per instance and reset on restart, and anyone can use up an account's ten sign-in tries for 15 minutes. A guest student could still join under someone else's name; they would show up as a second student, not change the first one's record. There are no schools or shared classes yet: a class has one owner. The Content-Security-Policy still allows inline scripts, because the pages are built ahead of time and can't carry a fresh nonce.

## What is deliberately not here

- **Row level security.** Browsers never reach the database; only the API does, and every route checks the class or student it is asked about (`deps.py`, `accounts.py`). Policies would apply to one trusted login.
- **Redis.** There is one server, and answers worth keeping are already shared in Postgres. It becomes useful with a second server, for shared limits and live messages.
- **A job queue, workers and a dead-letter queue.** The only long job is a lesson, and its teacher is watching it. It runs on its own thread, streams, and is retried by the person who asked.
- **Read replicas, partitions, materialized views, many regions, mTLS, service discovery, event streaming.** One server and one small database. The slowest report reads at most 60 lessons.
- **Webhook signature checks.** Nothing sends webhooks to MindStage.
- **A second CDN.** Vercel already serves pages and scripts from its edge, and scripts are cached for a year under names that change with every release.
