# API

The server is FastAPI, so a local copy also describes itself: start the backend and open http://localhost:8000/docs for every field.

## Who may call what

MindStage works without an account, so there are three ways to show who you are:

| Sent as | Who it is |
|:--|:--|
| `X-Teacher-Token` header | The teacher of a class made without an account. Given once, when the class is made |
| `X-Student-Key` header | A student without an account. A random key kept in their browser |
| `Authorization: Bearer …` | Someone signed in. The token lasts 15 minutes and is renewed from a cookie that scripts can't read |

A class that belongs to an account opens only for that account. Calls that use the AI have limits, and a busy server answers `503` with `Retry-After`.

`POST /api/classrooms` and `/review` take an `Idempotency-Key` header, so a browser that retries after a lost reply doesn't do the work twice.

## Classes and lessons

| Address | What it does | For |
|:--|:--|:--|
| `POST /api/classrooms` | Makes a class with a six-letter code | Anyone |
| `GET /api/classrooms/{code}` | Says whether a class exists, and a little about it | Anyone |
| `POST /api/classrooms/{code}/lesson` | Writes the lesson from a topic, notes or a file. The file can be a PDF, PowerPoint, Word, Excel, OpenDocument, RTF, CSV, web or text file, or a photo. `shots` are pictures of PDF pages (`3.jpg` is page 3). With `early`, it answers once the first scenes are ready | Teacher |
| `GET /api/classrooms/{code}/lesson` | The lesson, with an ETag so a reload is a short `304` | Class |
| `POST /api/classrooms/{code}/said` | The lesson's words in another language | Class |
| `POST /api/classrooms/{code}/ask` | Answers a doubt from the notes, with the passages used | Class |
| `POST /api/classrooms/{code}/explain` | Explains one scene again: simpler, by example, or for an exam | Class |
| `POST /api/hear` | Turns a short recording into text, for browsers that can't listen themselves. The sound is not kept | Anyone |
| `POST /api/classrooms/{code}/cue` | What to say, what to ask and the mistake to expect | Teacher |
| `GET /api/classrooms/{code}/report` | Answers, doubts and "I'm lost" taps | Teacher |
| `POST /api/classrooms/{code}/insights` | What to teach again, written from that report | Teacher |
| `GET /api/classrooms/{code}/marks` | What each student did in one lesson, a mark suggested by a fixed rule, and the saved mark | Teacher |
| `POST /api/classrooms/{code}/marks` | Gives, changes or takes back marks. Safe to send twice | Teacher |
| `GET /api/classrooms/{code}/marks/{ref}` | One student's answers, questions and drawings in that lesson | Teacher |
| `POST /api/overview` | Weak topics and who needs help, across a teacher's classes | Teacher |

## Whiteboard

| Address | What it does | For |
|:--|:--|:--|
| `GET /api/classrooms/{code}/ink` | The marks on every page | Class |
| `POST /api/classrooms/{code}/ink` | Adds or removes marks on one page. Safe to send twice | Teacher |
| `GET /api/classrooms/{code}/note-pages/{n}` | One page of the teacher's own notes, as lines or a picture. `note_pages` in the lesson says how many there are | Teacher; the class once it has been on the board |
| `GET /api/classrooms/{code}/draw-task` | The newest "Everyone draws" task. A student sees only their own sheet | Class |
| `POST /api/classrooms/{code}/draw-task` | Starts one | Teacher |
| `POST /api/classrooms/{code}/draw-task/{id}` | Stops or reopens it, or shows one sheet to everyone, without a name | Teacher |
| `POST /api/classrooms/{code}/draw-task/{id}/sketch` | Saves a student's sheet | Student |
| `POST /api/classrooms/{code}/sketch-check` | Says what a drawing got right and what is missing. Nothing is stored | Class |

## Revision and study

| Address | What it does |
|:--|:--|
| `GET /api/me` | What this student should revise now, and how far they have come |
| `POST /api/me/forget` | Deletes that progress |
| `POST /api/classrooms/{code}/review` | Saves one revision answer. The server marks it |
| `POST /api/classrooms/{code}/coach` | Why this wrong option was tempting, and a new question on the same idea |
| `POST /api/classrooms/{code}/challenge` | Four harder questions, shared by the class |
| `POST /api/study/stuck` | Hints for one question, which the page opens one at a time |
| `POST /api/study/plan` | A chapter split into periods |
| `POST /api/study/room` | One period for two to four classes in the same room |
| `POST /api/study/basics` | What a class should know before a topic, with a question on each |
| `POST /api/study/work` | Three jobs that use a topic, and one task |

## Accounts

Under `/api/auth`: `signup`, `login`, `reset`, `refresh`, `logout`, `logout-others`, `devices`, `devices/{id}/sign-out`, `activity`, `password`, `recovery-code`, `two-step/start`, `two-step/confirm`, `two-step/off` and `delete`. All are `POST`.

Under `/api/account`: `POST name`, `GET classes`, `POST classes/{code}/delete`, and `POST claim`, which moves work made before signing in into the account.

## Health

`GET /api/health` answers when the server is awake. `GET /api/ready` also asks the database.

## The live socket

`/ws/{code}` carries a live class. Messages are JSON with a `type`.

| Sent by | `type` | What it means |
|:--|:--|:--|
| Teacher | `goto` | Move everyone to scene `index` |
| Teacher | `page` | Open a blank whiteboard page (`w1`) or a page of the notes (`n1`), or go back to the lesson |
| Student | `answer` | An answer to a checkpoint. Only the first one counts |
| Student | `lost` | "I'm lost" on this scene, on or off |
| Server, to all | `scene`, `page`, `lesson`, `lesson_ready`, `ink`, `task` | The class moved, the lesson changed, or something was drawn |
| Server, to the student | `answer_result` | Whether their answer was right |
| Server, to teachers | `stats`, `doubt`, `lost`, `presence`, `sketch` | What the class is doing |

A message can be up to 2 KB. A socket may send about 5 a second, and is closed if it keeps flooding. A class holds up to 300.

The routes are in [`main.py`](../backend/app/main.py), [`accounts.py`](../backend/app/accounts.py), [`whiteboard.py`](../backend/app/whiteboard.py), [`languages.py`](../backend/app/languages.py), [`study.py`](../backend/app/study.py) and [`school.py`](../backend/app/school.py).
