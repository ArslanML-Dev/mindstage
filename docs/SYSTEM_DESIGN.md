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
| Story narration (English) | 1 query | Text comes from the lesson; the browser speaks it |
| Story narration (Hindi) | 1 Gemini call per lesson, then cached | Translations are shared by the whole class |

## Where state lives

The API process keeps only open WebSockets. Everything else is in Postgres:

- `classrooms.current_scene`: a reconnecting student lands on the right scene.
- `answers`: unique on (lesson, student, scene, question), so only the first answer counts and live charts can't be stuffed. Indexed on (lesson, scene, question) for the live stats query.
- `lessons`: a class keeps every lesson it was taught; the newest is the live one. Older lessons stay so students can still revise them.
- `reviews`: one row per revision answer, only ever added.
- `lost_signals`: unique on (lesson, scene, student). Survives restarts and feeds the after-class insights.
- `ai_cache`: SHA-256 key to JSON value. Shared by every instance.

## The learning loop

`backend/app/progress.py` turns answers into a student's plan (`GET /api/me`) and a teacher's report (`POST /api/overview`).

- **A log, not a score.** Class answers and revision answers are stored as attempts. Boxes, due dates and accuracy are worked out by replaying them, so changing a rule needs no data migration and no stored score can drift.
- **The rule.** Right first time goes to box 1; right when due moves up a box (1, 3, 7, 16 days); right too early changes nothing, so cramming doesn't count; wrong goes back to box 0. A right answer on a scene marked "I'm lost" still starts in box 0.
- **Small numbers.** Rankings use (right + 1) / (total + 2), so 0 of 1 doesn't outrank 5 of 30. Nothing is said about a topic or student with fewer than three signals. An "I'm lost" tap counts as one miss.
- **Across classes.** The same notes give the same cached lesson, so 9A and 9B share scene titles and their topics line up. Lessons made from different notes do not merge.
- **Cost.** The report reads at most 60 lessons in a fixed number of queries, however many classes there are. No AI is involved. AI only explains a mistake when a student asks (`/coach`), cached per wrong option.
- **Identity.** A student is a random 100-bit key kept in the browser, one per name because devices are shared. The server stores its SHA-256 hash. "Delete my progress" removes revision history and renames class answers under a fresh random id per class, so class totals stay true.

## Scaling out

One free Render instance holds a few hundred sockets comfortably; each class is capped at 300 sockets per instance. Past that:

1. **More API instances.** REST is already stateless. Sockets in one class must see each other's messages, so either route by class code (sticky sessions on the `/ws/{code}` path), or replace `LiveHub._send` fan-out with Redis pub/sub on a channel per class code. Nothing else changes, because no other state is in memory.
2. **Rate limits.** `ratelimit.py` keeps a sliding window per instance, so N instances allow N times the limit. Moving the deque to Redis `INCR` + `EXPIRE` makes it global.
3. **Database.** Use Neon's pooled connection string; each instance opens at most 15 connections (`pool_size=5, max_overflow=10`). Vector search uses an HNSW index and is always filtered to one class.
4. **Cold starts.** The free Render service sleeps after 15 idle minutes and takes 30-60 s to wake; on 16 Dec 2026 the logs showed exactly that before a class was created. Three fixes:
   - `.github/workflows/keep-warm.yml` pings `/api/health` every 10 minutes from 07:30 to 22:30 IST. That is about 465 instance-hours a month, leaving room for the workspace's other free service inside Render's 750.
   - Every page pings the API as it opens (`ServerStatus`), retries GETs with backoff and says honestly when the server is still waking.
   - Lesson generation, the one slow call, embeds the notes in parallel with writing the lesson, and reuses a cached lesson for identical notes or topics (`build_lesson` in `main.py`, keyed by `ai.ENGINE_VERSION` so a prompt change invalidates it).

## Smartboard mode and joining

The main mode needs no student devices: `/board` creates a class and its lesson in one step (from a topic, notes or a file) and `/board/[code]` presents it. When the lesson came from a bare topic, its own summary and stories are indexed as the class notes, so "ask the board" still answers from something the class has seen. The presenter connects as the teacher, so any students who joined online follow the same scene. Joining online is a scan: the QR code encodes `/class/CODE`, drawn by a small dependency-free encoder in `frontend/lib/qr.ts` whose output was checked by decoding it with OpenCV for versions 1, 4, 7 and 10.

## Security

| Threat | Control | Where |
|---|---|---|
| Stolen database dump gives access | Teacher tokens and student keys stored as SHA-256 hashes; compared in constant time | `security.py`, migration `0002` |
| Bot creates classes | Honeypot field, 10 per minute per IP, 120 per minute overall | `main.py`, `ratelimit.py` |
| Gemini quota burned | Per-class limits on lesson, ask, explain, insights, narration, coach; caching | `ratelimit.py`, `cache.py` |
| Student claims progress they did not earn | The server marks every revision answer; early repeats do not move a card | `main.py`, `progress.py` |
| Teacher opens someone else's class report | Each class needs its own key; a class with a wrong key is left out | `main.py` |
| Socket flooding | 2 KB message cap, token bucket (5/s, burst 20), disconnect after 50 dropped messages, 300 sockets per class, 240 new sockets per minute per IP | `main.py`, `ratelimit.py`, `live.py` |
| Cross-site socket hijack | Origin check on the WebSocket upgrade when `CORS_ORIGINS` is not `*` | `main.py` |
| Huge uploads | 11 MB request cap before the body is read; files read up to 10 MB | `security.py`, `notes.py` |
| Script injection via names | Control characters and `< >` stripped, 40-character cap; React escapes output | `security.py` |
| LLM output running in the browser | Lesson JSON validated by Pydantic; slider formulas whitelisted | `schemas.py` |
| Clickjacking, MIME sniffing | `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` on API and site; HSTS on the site | `security.py`, `next.config.ts` |
| Secrets in the repo | Keys only in Render/Vercel env vars; `.env` blocked from git and from Claude reads | `.gitignore`, `.claude/settings.json` |

**Client IP.** Behind Render's proxy the client IP is taken from `CF-Connecting-IP`, else the last `X-Forwarded-For` hop. Per-IP limits stay generous because a whole school can share one public IP; class actions are limited per class code instead.

**Known limits.** There are no teacher accounts: whoever holds the teacher key is the teacher, and "My classes" lives in one browser. Student names are not authenticated, so a student could join under someone else's name; they would show up as a second student, not change the first one's record. Both are fine for a classroom tool with a 6-letter code; accounts (for example Google sign-in) are the next step if it is used across a school.
