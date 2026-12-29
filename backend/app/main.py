"""MindStage API — FastAPI service for classrooms, AI lessons, RAG doubts and live sync."""
import asyncio
import contextlib
import json
import logging
import re
import secrets
import string
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from queue import Queue
from threading import Thread
from typing import Annotated

from anyio import from_thread

from fastapi import (Depends, FastAPI, File, Form, Header, HTTPException, Request, Response, UploadFile, WebSocket,
                     WebSocketDisconnect)
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import case, delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import accounts, ai, awake, cache, hear, housekeeping, languages, marks, observe, pools, progress, rag, ratelimit, ready, school, sheets, study, whiteboard
from .accounts import current_user, owns, student_identity, user_for_access
from .config import get_settings
from .db import Answer, Classroom, Doubt, Lesson, NoteChunk, NotePage, Review, SessionLocal, User, engine as database, get_db, now, release
from .deps import get_classroom, require_teacher
from .live import hub
from .notes import MAX_BYTES, NotesError, extract_text
from .ratelimit import TokenBucket
from .schemas import (AskIn, AskOut, ClassroomCreate, ClassroomCreated, ClassroomInfo, ExplainIn, ExplainOut,
                      InsightsOut, LessonOut, Source, CueIn, CueOut, ChallengeOut,
                      CoachIn, CoachOut, OverviewIn, OverviewOut, ProgressOut, ReviewIn, ReviewOut)
from .schemas import BLANK_PAGE, NOTE_PAGE, Lesson as LessonSchema
from .security import (HardeningMiddleware, clean_name, client_ip, hash_token, redact_server_logs, request_ip,
                       token_matches)

redact_server_logs()
observe.json_logs()
log = logging.getLogger("uvicorn.error")

MAX_WS_MESSAGE = 2048  # bytes; real live messages are under 100

_writing: set[Thread] = set()  # lessons being written now
LAST_LESSONS = 15  # seconds a stopping server gives them to finish; Render stops it for good after 30


def finish_lessons() -> None:
    until = time.monotonic() + LAST_LESSONS
    for thread in list(_writing):
        thread.join(max(0.0, until - time.monotonic()))


@contextlib.asynccontextmanager
async def lifespan(_: FastAPI):
    chores = [asyncio.create_task(housekeeping.keep_tidy()), asyncio.create_task(awake.keep_awake()),
              *([asyncio.create_task(awake.warm_up())] if get_settings().ai_enabled else [])]
    yield
    for chore in chores:
        chore.cancel()
    await run_in_threadpool(finish_lessons)


app = FastAPI(title="MindStage API", version="1.0.0", lifespan=lifespan,
              description="AI classroom: notes → cinematic lessons, live sync, and RAG answers from the notes.")
ORIGINS = [o.strip() for o in get_settings().allowed_origins.split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["GET", "POST"],
                   allow_headers=["Content-Type", "X-Teacher-Token", "X-Student-Key", "Authorization", "If-None-Match", "Idempotency-Key"],
                   expose_headers=["ETag", "X-Request-ID", "Retry-After"], max_age=86_400)
app.add_middleware(HardeningMiddleware)
app.add_middleware(observe.Observe)
observe.start_tracing(app, database)
app.include_router(accounts.auth)
app.include_router(accounts.account)
app.include_router(whiteboard.router)
app.include_router(study.router)
app.include_router(school.router)
app.include_router(languages.router)
app.include_router(hear.router)
app.include_router(marks.router)

CODE_ALPHABET = string.ascii_uppercase.replace("O", "").replace("I", "") + "23456789"


def new_code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))


def origin_allowed(origin: str | None) -> bool:
    """Browsers send Origin on WebSocket upgrades; CORS doesn't cover sockets, so check it here."""
    return "*" in ORIGINS or not origin or origin in ORIGINS


def normalise(question: str) -> str:
    """Lower-case, drop punctuation and extra spaces, so repeated doubts share one cache entry."""
    return " ".join("".join(ch for ch in question.lower() if ch.isalnum() or ch.isspace()).split())


@app.get("/api/health")
def health():
    return {"status": "ok", "ai": "gemini" if get_settings().ai_enabled else "demo"}


RequestKey = Annotated[str | None, Header(min_length=16, max_length=80)]


def request_hash(key: str | None, *whose) -> str | None:
    """An Idempotency-Key as stored: hashed with who sent it, so nobody else can replay it."""
    return cache.make_key("request", key, *whose) if key else None


def _commit_once(db: Session) -> None:
    """Save a row that carries a request key. The same request arriving twice at one moment is told to ask again."""
    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(503, "That is already being saved. Try again in a moment.", headers={"Retry-After": "1"}) from e


@app.post("/api/classrooms", response_model=ClassroomCreated, status_code=201)
def create_classroom(body: ClassroomCreate, request: Request, user: User | None = Depends(current_user),
                     idempotency_key: RequestKey = None, db: Session = Depends(get_db)):
    if body.website:  # honeypot: the field is hidden from people, so only form-filling bots fill it
        raise HTTPException(400, "Could not create the class.")
    ratelimit.check("create_classroom_ip", request_ip(request))
    ratelimit.check("create_classroom")
    token, once = secrets.token_urlsafe(32), request_hash(idempotency_key, user.id if user else 0)
    if once and (room := db.scalar(select(Classroom).where(Classroom.request_id == once))):
        # The browser asked again because the first answer got lost. Same class; the lost key is replaced.
        room.teacher_token = hash_token(token)
        db.commit()
        return ClassroomCreated(code=room.code, title=room.title, teacher_token="" if user else token)
    code = body.code or new_code()
    while db.scalar(select(Classroom.id).where(Classroom.code == code)):
        code = new_code()
    room = Classroom(code=code, title=clean_name(body.title, "My class")[:120], teacher_token=hash_token(token),
                     owner_id=user.id if user else None, request_id=once)
    db.add(room)
    _commit_once(db)
    return ClassroomCreated(code=room.code, title=room.title, teacher_token="" if user else token)  # shown once, stored hashed


@app.get("/api/classrooms/{code}", response_model=ClassroomInfo)
def classroom_info(code: str, db: Session = Depends(get_db)):
    room = get_classroom(code, db)
    return ClassroomInfo(code=room.code, title=room.title, current_scene=room.current_scene,
                         has_lesson=room.lesson is not None)


@app.get("/api/ready")
def is_ready(db: Session = Depends(get_db)):
    """Whether the database answers too. /api/health stays free of it, so keeping the server awake doesn't keep Neon awake."""
    db.execute(select(1))
    return {"status": "ready"}


def lesson_text(lesson: LessonSchema) -> str:
    """The lesson as plain notes, so a class taught from a bare topic still has something for doubts to search."""
    parts = list(lesson.summary_notes)
    for sc in lesson.scenes:
        parts += [f"{sc.title}. {sc.story}", sc.analogy]
    return "\n\n".join(p for p in parts if p)


def build_lesson(db: Session, text: str, from_topic: bool = False, level: str = "", on_draft=None):
    """Generate the lesson and embed the notes at the same time (two independent Gemini calls), and reuse a
    lesson already made from identical notes, so a repeat run or a second class with the same notes is instant.
    From a bare topic the notes are the lesson itself, so they are embedded after it is written."""
    key = cache.make_key("lesson", ai.ENGINE_VERSION, from_topic, text, *([level] if level else []))
    with ThreadPoolExecutor(max_workers=2) as pool:
        embedding = None if from_topic else pool.submit(rag.embed_notes, text)
        made = ready.lesson_for(text) if from_topic and not level else None
        hit = None if made else cache.get(db, key)
        if made or hit:
            lesson, engine = (made, ready.ENGINE) if made else (LessonSchema.model_validate(hit["lesson"]), hit["engine"])
            if on_draft:  # nothing to wait for: the class starts now, and the notes are indexed behind it
                on_draft(lesson, engine)
        else:
            lesson, engine = ai.generate_lesson(text, from_topic, *([study.LEVELS[level]] if level else []),
                                                **({"on_draft": on_draft} if on_draft else {}))
            if engine != "demo" and len(lesson.scenes) >= 3:
                cache.put(db, key, {"lesson": lesson.model_dump(by_alias=True), "engine": engine})
        notes = lesson_text(lesson) if from_topic else text
        try:
            return lesson, engine, notes, rag.embed_notes(notes) if from_topic else embedding.result()
        except ai.AIError as e:
            if not on_draft:
                raise
            # The class may already be looking at this lesson: without the index only "ask a doubt" is missing.
            log.warning("ai: notes were not indexed: %s", e)
            return lesson, engine, notes, ([], [])


WRITING = timedelta(seconds=120)  # longer than the later scenes can take


def is_writing(row: Lesson) -> bool:
    return row.writing_until is not None and row.writing_until > now()


def make_lesson(room_id: int, text: str, from_topic: bool, level: str, pages: list[sheets.Page], tell,
                on_first=None) -> LessonOut:
    """Write a lesson, save it with the pages of the teacher's notes and tell the class. With `on_first`, the class gets the first scenes as soon as they
    exist (`on_first` receives them) and the rest is added to the same lesson: earlier scenes never change, so
    answers already given still count. `tell` sends one live message to the room."""
    with SessionLocal() as db:
        room, row = db.get(Classroom, room_id), None

        def save(lesson: LessonSchema, engine: str, writing: bool) -> LessonOut:
            nonlocal row
            new, row = row is None, row or Lesson(classroom_id=room_id)
            row.topic, row.content, row.engine = lesson.topic, lesson.model_dump(by_alias=True), engine
            row.writing_until = now() + WRITING if writing else None
            if new:  # earlier lessons stay: the newest is the live one, and students keep revising the rest
                db.add(row)
                room.current_scene, room.board_page = 0, ""
                db.flush()
                db.add_all(NotePage(lesson_id=row.id, n=i, lines=p.lines, picture=p.picture, mime=p.mime)
                           for i, p in enumerate(pages, 1))
            if writing:  # until the new notes are in, a doubt must not be answered from the last lesson's
                db.execute(delete(NoteChunk).where(NoteChunk.classroom_id == room_id))
            db.commit()
            for message in ({"type": "lesson"}, {"type": "scene", "index": 0}) if new else ({"type": "lesson_ready"},):
                tell(message)
            return LessonOut(code=room.code, engine=engine, lesson=lesson, lesson_id=row.id, writing=writing,
                             note_pages=len(pages))

        def first(lesson: LessonSchema, engine: str) -> None:
            on_first(save(lesson, engine, writing=True))

        lesson, engine, indexed, embedded = build_lesson(db, text, from_topic, level, first if on_first else None)
        chunks = rag.index_notes(db, room_id, indexed, embedded)
        out = save(lesson, engine, writing=False)
        out.chunks_indexed = chunks
        return out


def start_lesson(*job) -> LessonOut:
    """Run make_lesson on its own thread and answer with whatever comes first: the first scenes, the lesson or an error."""
    loop = from_thread.run_sync(asyncio.get_running_loop)
    first_out: Queue = Queue()
    room_id, code, *rest = job

    def tell(message: dict) -> None:
        asyncio.run_coroutine_threadsafe(hub.to_all(code, message), loop)

    def work() -> None:
        try:
            first_out.put(make_lesson(room_id, *rest, tell, first_out.put))
        except Exception as e:  # raised in the request if it is still waiting
            log.warning("lesson for %s ended early: %s", code, " ".join(str(e).split())[:200])
            first_out.put(e)
        finally:
            _writing.discard(thread)

    thread = Thread(target=work, daemon=True)
    _writing.add(thread)
    thread.start()
    first = first_out.get()
    if isinstance(first, Exception):
        raise first
    return first


@app.post("/api/classrooms/{code}/lesson", response_model=LessonOut)
@pools.slow("lesson")
def create_lesson(code: str, notes: str = Form(""), topic: str = Form("", max_length=120),
                  level: study.Level = Form(""), file: UploadFile | None = File(None), early: bool = Form(False),
                  shots: list[UploadFile] = File([]),
                  x_teacher_token: str | None = Header(None), user: User | None = Depends(current_user),
                  db: Session = Depends(get_db)):
    """`early` answers as soon as the first scenes are written, with `writing: true` until the rest has arrived.
    `shots` are pictures of PDF pages, drawn by the browser: "3.jpg" belongs to page 3."""
    room = get_classroom(code, db)
    require_teacher(room, x_teacher_token, user)
    ratelimit.check("lesson", room.code)
    release(db)
    text, name, data, read = notes.strip(), "", b"", ""
    try:
        if file is not None and file.filename:
            name, data = file.filename, file.file.read(MAX_BYTES + 1)  # never read more than the limit into memory
            read = extract_text(name, data)
            text = (text + "\n\n" + read).strip()
        from_topic = len(text) < 40 and len(topic.strip()) >= 3
        if from_topic:
            text = topic.strip()
        elif len(text) < 40:
            raise HTTPException(422, "Add a topic, a few sentences of notes, or upload a file.")
        elif topic.strip():
            text = f"Today's lesson: {topic.strip()}\n\n{text}"
        pages = [] if from_topic else sheets.pages_of(
            notes, name, data, read, [(s.filename or "", s.file.read(sheets.MAX_PICTURE + 1)) for s in shots[:sheets.MAX_PICTURES]])
        if early:
            return start_lesson(room.id, room.code, text, from_topic, level, pages)
        return make_lesson(room.id, text, from_topic, level, pages, lambda m: from_thread.run(hub.to_all, room.code, m))
    except (NotesError, ai.AIError) as e:
        raise HTTPException(422, str(e)) from e


@app.get("/api/classrooms/{code}/lesson", response_model=LessonOut)
def get_lesson(code: str, response: Response, if_none_match: str | None = Header(None),
               db: Session = Depends(get_db)):
    """The lesson with an ETag: a student who reloads or reconnects gets a tiny 304 instead of the JSON."""
    room = get_classroom(code, db)
    if not room.lesson:
        raise HTTPException(404, "The teacher hasn't started a lesson yet.")
    writing = is_writing(room.lesson)
    etag = f'"lesson-{room.lesson.id}{"-writing" if writing else ""}"'
    headers = {"ETag": etag, "Cache-Control": "no-cache"}
    if if_none_match == etag:
        return Response(status_code=304, headers=headers)
    response.headers.update(headers)
    return LessonOut(code=room.code, engine=room.lesson.engine, lesson_id=room.lesson.id, writing=writing,
                     note_pages=db.scalar(select(func.count()).where(NotePage.lesson_id == room.lesson.id)),
                     lesson=LessonSchema.model_validate(room.lesson.content))


@app.post("/api/classrooms/{code}/ask", response_model=AskOut)
async def ask(code: str, body: AskIn, x_student_key: str | None = Header(None),
              user: User | None = Depends(current_user)):
    ratelimit.check("ask", code.upper())
    student = user.name if user else clean_name(body.student)
    in_lang = () if body.lang == "en" else (body.lang,)  # English keeps the keys it had

    def work():
        with SessionLocal() as db:
            room = get_classroom(code, db)
            key = cache.make_key("ask", room.id, room.lesson.id if room.lesson else 0, normalise(body.question), *in_lang)
            with cache.turn(db, key) as out:
                if out is None:
                    hits = rag.search(db, room.id, body.question)
                    text = ai.answer(body.question, [c.text for c, _ in hits], languages.NAMES[body.lang])
                    sources = [Source(position=c.position, text=c.text[:300], score=s) for c, s in hits]
                    out = AskOut(answer=text, sources=sources).model_dump()
                    if hits:
                        cache.put(db, key, out)
            db.add(Doubt(classroom_id=room.id, lesson_id=room.lesson.id if room.lesson else None,
                         student_id=student_identity(user, x_student_key, room.id, student), student=student,
                         question=body.question, answer=out["answer"],
                         sources=out["sources"]))
            db.commit()
            return room.code, AskOut.model_validate(out)

    try:
        room_code, out = await pools.run("answer", work)
    except ai.AIError as e:
        raise HTTPException(502, str(e)) from e
    await hub.to_teachers(room_code, {"type": "doubt", "student": student, "question": body.question,
                                      "answer": out.answer})
    return out


@app.post("/api/classrooms/{code}/explain", response_model=ExplainOut)
async def explain(code: str, body: ExplainIn):
    """GenAI: re-explain the current scene for one student (simpler / example / exam), grounded in the notes.
    Cached per lesson, scene and style, so a whole class asking the same thing costs one AI call."""
    ratelimit.check("explain", code.upper())

    def work():
        with SessionLocal() as db:
            room = get_classroom(code, db)
            if not room.lesson:
                raise HTTPException(404, "The teacher hasn't started a lesson yet.")
            lesson = LessonSchema.model_validate(room.lesson.content)
            if body.scene >= len(lesson.scenes):
                raise HTTPException(422, "That scene doesn't exist.")
            key = cache.make_key("explain", room.lesson.id, body.scene, body.style, *(() if body.lang == "en" else (body.lang,)))
            with cache.turn(db, key) as hit:
                if hit:
                    return hit["text"], hit["engine"]
                sc = lesson.scenes[body.scene]
                hits = rag.search(db, room.id, f"{sc.title}. {sc.story}", k=3)
                text, engine = ai.explain(body.style, sc.title, sc.story, sc.analogy, [c.text for c, _ in hits],
                                          languages.NAMES[body.lang])
                cache.put(db, key, {"text": text, "engine": engine})
                return text, engine

    try:
        text, engine = await pools.run("answer", work)
    except ai.AIError as e:
        raise HTTPException(502, str(e)) from e
    return ExplainOut(style=body.style, text=text, engine=engine)


def _question_stats(db: Session, room: Classroom) -> list[dict]:
    """Every checkpoint question with its answer counts per option."""
    lesson = LessonSchema.model_validate(room.lesson.content)
    rows = db.execute(select(Answer.scene, Answer.question, Answer.choice, func.count())
                      .where(Answer.lesson_id == room.lesson.id)
                      .group_by(Answer.scene, Answer.question, Answer.choice)).all()
    counts: dict[tuple[int, int], list[int]] = {}
    for scene, question, choice, n in rows:
        if 0 <= choice < 4:
            counts.setdefault((scene, question), [0, 0, 0, 0])[choice] = n
    out = []
    for si, sc in enumerate(lesson.scenes):
        for qi, q in enumerate(sc.mcqs):
            c = counts.get((si, qi), [0, 0, 0, 0])
            total = sum(c)
            out.append({"scene": si, "question_index": qi, "scene_title": sc.title, "question": q.question,
                        "options": q.options, "answer_index": q.answer_index, "counts": c,
                        "accuracy": c[q.answer_index] / total if total else 0.0})
    return out


@app.get("/api/classrooms/{code}/report")
def report(code: str, x_teacher_token: str | None = Header(None), user: User | None = Depends(current_user),
           db: Session = Depends(get_db)):
    room = get_classroom(code, db)
    require_teacher(room, x_teacher_token, user)
    lesson_id = room.lesson.id if room.lesson else None
    rows = db.execute(select(func.max(Answer.student), func.count(), func.sum(case((Answer.correct, 1), else_=0)))
                      .where(Answer.lesson_id == lesson_id).group_by(Answer.student_id)).all()
    doubts = db.scalars(select(Doubt).where(Doubt.classroom_id == room.id, Doubt.lesson_id == lesson_id).order_by(Doubt.id.desc()).limit(500)).all()[::-1]
    questions = _question_stats(db, room) if room.lesson else []
    return {"students": [{"name": n, "answered": a, "correct": int(c or 0)} for n, a, c in rows],
            "doubts": [{"student": d.student, "question": d.question, "answer": d.answer} for d in doubts],
            "questions": [{"scene": q["scene"], "question": q["question_index"], "counts": q["counts"]}
                          for q in questions],
            "lost": {str(k): v for k, v in (hub.lost_counts(db, lesson_id) if lesson_id else {}).items()}}


@app.post("/api/classrooms/{code}/insights", response_model=InsightsOut)
async def insights(code: str, x_teacher_token: str | None = Header(None),
                   user: User | None = Depends(current_user)):
    """GenAI: an after-class report built from quiz answers, doubts and 'I'm lost' signals."""
    ratelimit.check("insights", code.upper())

    def work():
        with SessionLocal() as db:
            room = get_classroom(code, db)
            require_teacher(room, x_teacher_token, user)
            if not room.lesson:
                raise HTTPException(404, "Generate a lesson first.")
            questions = _question_stats(db, room)
            doubts = db.scalars(select(Doubt.question).where(Doubt.lesson_id == room.lesson.id)
                                .order_by(Doubt.created_at).limit(500)).all()
            students = db.scalar(select(func.count(func.distinct(Answer.student_id)))
                                 .where(Answer.lesson_id == room.lesson.id)) or 0
            lost = hub.lost_counts(db, room.lesson.id)
            release(db)
            result, engine = ai.class_insights(room.lesson.topic, questions, lost, list(doubts))
            answers = sum(sum(q["counts"]) for q in questions)
            right = sum(q["counts"][q["answer_index"]] for q in questions)
            return InsightsOut(engine=engine, accuracy=right / answers if answers else None, answers=answers,
                               students=students, insights=result)

    try:
        return await pools.run("answer", work)
    except ai.AIError as e:
        raise HTTPException(502, str(e)) from e


@app.post("/api/classrooms/{code}/cue", response_model=CueOut)
async def cue(code: str, body: CueIn, x_teacher_token: str | None = Header(None),
              user: User | None = Depends(current_user)):
    """GenAI prompter: talking points, a question for the room and a likely misconception, for one scene.
    Teacher only; cached per lesson and scene."""

    def work():
        with SessionLocal() as db:
            room = get_classroom(code, db)
            require_teacher(room, x_teacher_token, user)
            if not room.lesson:
                raise HTTPException(404, "Generate a lesson first.")
            lesson = LessonSchema.model_validate(room.lesson.content)
            if body.scene >= len(lesson.scenes):
                raise HTTPException(422, "That scene doesn't exist.")
            key = cache.make_key("cue", room.lesson.id, body.scene)
            with cache.turn(db, key) as hit:
                if hit:
                    return CueOut.model_validate(hit)
                ratelimit.check("cue", room.code)
                sc = lesson.scenes[body.scene]
                hits = rag.search(db, room.id, f"{sc.title}. {sc.story}", k=3)
                card, engine = ai.cue_card(sc.title, sc.story, sc.analogy, sc.mcqs[0].question, sc.mcqs[0].why,
                                           [c.text for c, _ in hits])
                out = CueOut(scene=body.scene, engine=engine, cue=card)
                cache.put(db, key, out.model_dump())
                return out

    try:
        return await pools.run("answer", work)
    except ai.AIError as e:
        raise HTTPException(502, str(e)) from e


@app.post("/api/classrooms/{code}/challenge", response_model=ChallengeOut)
async def challenge(code: str):
    """GenAI challenge round for revision: four new, harder questions, cached per lesson for the whole class."""

    def work():
        with SessionLocal() as db:
            room = get_classroom(code, db)
            if not room.lesson:
                raise HTTPException(404, "The teacher hasn't started a lesson yet.")
            key = cache.make_key("challenge", room.lesson.id)
            with cache.turn(db, key) as hit:
                if hit:
                    return ChallengeOut.model_validate(hit)
                ratelimit.check("challenge", room.code)
                lesson = LessonSchema.model_validate(room.lesson.content)
                hits = rag.search(db, room.id, lesson.topic, k=4)
                questions, engine = ai.challenge(lesson, [c.text for c, _ in hits])
                out = ChallengeOut(engine=engine, questions=questions)
                cache.put(db, key, out.model_dump())
                return out

    try:
        return await pools.run("answer", work)
    except ai.AIError as e:
        raise HTTPException(422, str(e)) from e


def require_student(user: User | None, key: str | None) -> str:
    student_id = student_identity(user, key)
    if student_id.startswith("name:"):
        raise HTTPException(400, "That progress code isn't complete. It has 20 letters and numbers.")
    return student_id


def find_question(db: Session, code: str, lesson_id: int, scene: int, question: int):
    """A question from any lesson this class was taught, with its scene."""
    room = get_classroom(code, db)
    row = db.get(Lesson, lesson_id)
    if not row or row.classroom_id != room.id:
        raise HTTPException(404, "That lesson isn't part of this class.")
    try:
        sc = LessonSchema.model_validate(row.content).scenes[scene]
        return sc, sc.mcqs[question]
    except IndexError as e:
        raise HTTPException(422, "That question doesn't exist.") from e


@app.get("/api/me", response_model=ProgressOut)
def my_progress(request: Request, x_student_key: str | None = Header(None),
                user: User | None = Depends(current_user), db: Session = Depends(get_db)):
    """What this student should revise now, and how far they have come. Opened by their account or their key."""
    ratelimit.check("progress_ip", request_ip(request))
    student_id = require_student(user, x_student_key)
    ratelimit.check("progress", student_id)
    out = progress.student_progress(db, student_id)
    out.marks = marks.marks_of(db, student_id)
    return out


@app.post("/api/me/forget")
def forget_me(x_student_key: str | None = Header(None), user: User | None = Depends(current_user),
              db: Session = Depends(get_db)):
    student_id = require_student(user, x_student_key)
    ratelimit.check("progress", student_id)
    accounts.forget_student(db, student_id)
    db.commit()
    return {"status": "forgotten"}


@app.post("/api/classrooms/{code}/review", response_model=ReviewOut)
def review(code: str, body: ReviewIn, x_student_key: str | None = Header(None), idempotency_key: RequestKey = None,
           user: User | None = Depends(current_user), db: Session = Depends(get_db)):
    """Log one revision answer. The server marks it, so progress can't be claimed, only earned."""
    student_id = require_student(user, x_student_key)
    ratelimit.check("review", student_id)
    ratelimit.check("review_class", code.upper())
    _, mcq = find_question(db, code, body.lesson_id, body.scene, body.question)
    correct, once = mcq.answer_index == body.choice, request_hash(idempotency_key, student_id)
    if once and (sent := db.scalar(select(Review).where(Review.request_id == once))):  # a retry: already counted
        return ReviewOut(correct=sent.correct,
                         back_in_days=progress.days_until_back(db, student_id, sent.lesson_id, sent.scene, sent.question))
    db.add(Review(lesson_id=body.lesson_id, student_id=student_id, student=user.name if user else clean_name(body.student),
                  scene=body.scene, question=body.question, correct=correct, request_id=once))
    _commit_once(db)
    days = progress.days_until_back(db, student_id, body.lesson_id, body.scene, body.question)
    return ReviewOut(correct=correct, back_in_days=days)


@app.post("/api/classrooms/{code}/coach", response_model=CoachOut)
async def coach(code: str, body: CoachIn):
    """GenAI: why this wrong option was tempting, plus a new question on the same idea. A question has only three
    wrong options, so a whole class making mistakes costs at most three calls per question."""

    def work():
        with SessionLocal() as db:
            scene, mcq = find_question(db, code, body.lesson_id, body.scene, body.question)
            if body.choice == mcq.answer_index:
                raise HTTPException(422, "That answer was right.")
            key = cache.make_key("coach", body.lesson_id, body.scene, body.question, body.choice)
            with cache.turn(db, key) as hit:
                if hit:
                    return CoachOut.model_validate(hit)
                ratelimit.check("coach", code.upper())
                result, engine = ai.coach(scene.title, scene.story, scene.analogy, mcq, body.choice)
                out = CoachOut(engine=engine, **result.model_dump())
                cache.put(db, key, out.model_dump())
                return out

    try:
        return await pools.run("answer", work)
    except ai.AIError as e:
        raise HTTPException(502, str(e)) from e


@app.post("/api/overview", response_model=OverviewOut)
def overview(body: OverviewIn, request: Request, user: User | None = Depends(current_user),
             db: Session = Depends(get_db)):
    """Weak topics and who needs help across a teacher's classes: the ones their account owns, plus any made without
    an account and opened by its own key. A class whose key doesn't match is left out."""
    ratelimit.check("overview_ip", request_ip(request))
    keys = {c.code.upper(): c.token for c in body.classes}
    rooms = [r for r in db.scalars(select(Classroom).where(Classroom.code.in_(keys)))
             if token_matches(keys[r.code], r.teacher_token)]
    if user:
        rooms += [r for r in db.scalars(select(Classroom).where(Classroom.owner_id == user.id)
                                        .order_by(Classroom.id.desc()).limit(200)) if r not in rooms]
    if not rooms and not user:
        raise HTTPException(403, "None of these classes could be opened with the keys in this browser.")
    return progress.teacher_overview(db, rooms)


def _scene_stats(db: Session, lesson_id: int, scene: int, question: int) -> dict:
    rows = db.execute(select(Answer.choice, func.count()).where(
        Answer.lesson_id == lesson_id, Answer.scene == scene, Answer.question == question)
        .group_by(Answer.choice)).all()
    counts = [0, 0, 0, 0]
    for choice, n in rows:
        counts[choice] = n
    return {"type": "stats", "scene": scene, "question": question, "counts": counts}


@app.websocket("/ws/{code}")
async def live(ws: WebSocket, code: str, role: str = "student", name: str = "Student", token: str = "",
               key: str = "", access_token: str = ""):
    code, name = code.upper(), clean_name(name)
    role = "teacher" if role == "teacher" else "student"
    ip = client_ip(ws.headers, ws.client.host if ws.client else None)
    if not origin_allowed(ws.headers.get("origin")) or not ratelimit.allow("ws_connect_ip", ip):
        await ws.close(code=4429)
        return

    def look_up():
        with SessionLocal() as db:
            return db.scalar(select(Classroom).where(Classroom.code == code)), user_for_access(db, access_token)

    # Database work runs on a worker thread, here and in _handle: one slow query must not freeze every live class.
    room, user = await run_in_threadpool(look_up)
    if access_token and not user:  # expired: the page fetches a new one and connects again
        await ws.close(code=4401)
        return
    if not room or (role == "teacher" and not owns(user, room) and not token_matches(token, room.teacher_token)):
        await ws.close(code=4403)
        return
    room_id, current = room.id, room.current_scene
    if user:
        name = user.name
    student_id = student_identity(user, key, room_id, name)
    if hub.is_full(code):
        await ws.close(code=4413)
        return
    await ws.accept()
    await ws.send_json({"type": "scene", "index": current})
    await hub.join(code, ws, role, name)
    bucket, dropped = TokenBucket(), 0
    try:
        while True:
            raw = await ws.receive_text()
            if len(raw) > MAX_WS_MESSAGE or not bucket.take():
                dropped += 1
                if dropped > 50:  # a client that keeps flooding is a bot: cut it off
                    await ws.close(code=4429)
                    break
                continue
            try:
                await _handle(ws, code, room_id, role, student_id, name, json.loads(raw))
            except (KeyError, ValueError, TypeError, IndexError, AttributeError):
                continue  # one malformed message must not drop the live connection
    except WebSocketDisconnect:
        pass
    finally:
        await hub.leave(code, ws)


def _move(room_id: int, **where) -> None:
    with SessionLocal() as db:
        room = db.get(Classroom, room_id)
        for field, value in where.items():
            setattr(room, field, value)
        db.commit()


def _open_page(room_id: int, page: str) -> bool:
    """Put a page on the board. A page of the notes counts as shown from then on, so students can open it too."""
    with SessionLocal() as db:
        room = db.get(Classroom, room_id)
        if page.startswith("n"):
            note = db.scalar(select(NotePage).where(NotePage.lesson_id == room.lesson.id, NotePage.n == int(page[1:]))) if room.lesson else None
            if not note:
                return False
            note.shown = True
        room.board_page = page
        db.commit()
        return True


def _save_answer(room_id: int, student_id: str, name: str, scene: int, question: int, choice: int, lesson_id):
    """Store a checkpoint answer. Returns the answer that counts and the new stats, or None if it came too late."""
    with SessionLocal() as db:
        row = db.get(Classroom, room_id).lesson
        if lesson_id not in (None, row.id):  # sent late, after the teacher started a new lesson
            return None
        lesson = LessonSchema.model_validate(row.content)
        correct = lesson.scenes[scene].mcqs[question].answer_index == choice
        # Only the first answer counts: a refresh or a script can't stuff the live stats.
        db.execute(insert(Answer).values(classroom_id=room_id, lesson_id=row.id, student_id=student_id, student=name,
                                         scene=scene, question=question, choice=choice, correct=correct)
                   .on_conflict_do_nothing(constraint="uq_answer_once"))
        db.commit()
        first = db.execute(select(Answer.choice, Answer.correct).where(
            Answer.lesson_id == row.id, Answer.student_id == student_id, Answer.scene == scene,
            Answer.question == question)).one()
        return first, _scene_stats(db, row.id, scene, question)


async def _handle(ws: WebSocket, code: str, room_id: int, role: str, student_id: str, name: str, msg: dict):
    """Apply one live message: teacher scene change, student checkpoint answer, or student 'I'm lost'."""
    kind = msg.get("type")
    if role == "teacher" and kind == "goto":
        index = int(msg.get("index", 0))
        if not 0 <= index < 50:  # a lesson has at most a handful of scenes
            return
        await run_in_threadpool(_move, room_id, current_scene=index, board_page="")
        await hub.to_all(code, {"type": "scene", "index": index})
    elif role == "teacher" and kind == "page":  # a blank whiteboard page, a page of the notes, or "" for the lesson
        page = str(msg.get("page", ""))
        if page and not re.fullmatch(f"{BLANK_PAGE}|{NOTE_PAGE}", page):
            return
        if not await run_in_threadpool(_open_page, room_id, page):
            return
        await hub.to_all(code, {"type": "page", "page": page})
    elif role == "student" and kind == "answer":
        scene, question, choice = int(msg["scene"]), int(msg["question"]), int(msg["choice"])
        if min(scene, question, choice) < 0 or choice > 3:
            return
        saved = await run_in_threadpool(_save_answer, room_id, student_id, name, scene, question, choice, msg.get("lesson_id"))
        if not saved:
            return
        first, stats = saved
        await ws.send_json({"type": "answer_result", "scene": scene, "question": question,
                            "choice": first.choice, "correct": first.correct})
        await hub.to_teachers(code, stats)
    elif role == "student" and kind == "lost":
        scene = int(msg["scene"])
        if 0 <= scene < 50:
            count = await run_in_threadpool(hub.mark_lost, room_id, scene, student_id, name, bool(msg.get("on", True)))
            await hub.to_teachers(code, {"type": "lost", "scene": scene, "count": count})
