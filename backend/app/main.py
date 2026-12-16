"""MindStage API — FastAPI service for classrooms, AI lessons, RAG doubts and live sync."""
import json
import secrets
import string
from concurrent.futures import ThreadPoolExecutor

from anyio import from_thread

from fastapi import (Depends, FastAPI, File, Form, Header, HTTPException, Request, Response, UploadFile, WebSocket,
                     WebSocketDisconnect)
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import case, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from . import ai, cache, rag, ratelimit
from .config import get_settings
from .db import Answer, Classroom, Doubt, Lesson, SessionLocal, get_db
from .live import hub
from .notes import MAX_BYTES, NotesError, extract_text
from .ratelimit import TokenBucket
from .schemas import (AskIn, AskOut, ClassroomCreate, ClassroomCreated, ClassroomInfo, ExplainIn, ExplainOut,
                      InsightsOut, LessonOut, NarrationIn, NarrationOut, Source, CueIn, CueOut, ChallengeOut)
from .schemas import Lesson as LessonSchema
from .security import (HardeningMiddleware, clean_name, client_ip, hash_token, redact_server_logs, request_ip,
                       token_matches)

redact_server_logs()

MAX_WS_MESSAGE = 2048  # bytes; real live messages are under 100

app = FastAPI(title="MindStage API", version="1.0.0",
              description="AI classroom: notes → cinematic lessons, live sync, and RAG answers from the notes.")
ORIGINS = [o.strip() for o in get_settings().cors_origins.split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["GET", "POST"],
                   allow_headers=["Content-Type", "X-Teacher-Token", "If-None-Match"], expose_headers=["ETag"])
app.add_middleware(HardeningMiddleware)

CODE_ALPHABET = string.ascii_uppercase.replace("O", "").replace("I", "") + "23456789"


def new_code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))


def get_classroom(code: str, db: Session) -> Classroom:
    room = db.scalar(select(Classroom).where(Classroom.code == code.upper()))
    if not room:
        raise HTTPException(404, "No class with that code.")
    return room


def require_teacher(room: Classroom, token: str | None):
    if not token_matches(token, room.teacher_token):
        raise HTTPException(403, "Only the teacher can do this.")


def origin_allowed(origin: str | None) -> bool:
    """Browsers send Origin on WebSocket upgrades; CORS doesn't cover sockets, so check it here."""
    return "*" in ORIGINS or not origin or origin in ORIGINS


def normalise(question: str) -> str:
    """Lower-case, drop punctuation and extra spaces, so repeated doubts share one cache entry."""
    return " ".join("".join(ch for ch in question.lower() if ch.isalnum() or ch.isspace()).split())


@app.get("/api/health")
def health():
    return {"status": "ok", "ai": "gemini" if get_settings().ai_enabled else "demo"}


@app.post("/api/classrooms", response_model=ClassroomCreated, status_code=201)
def create_classroom(body: ClassroomCreate, request: Request, db: Session = Depends(get_db)):
    if body.website:  # honeypot: the field is hidden from people, so only form-filling bots fill it
        raise HTTPException(400, "Could not create the class.")
    ratelimit.check("create_classroom_ip", request_ip(request))
    ratelimit.check("create_classroom")
    while True:
        code = new_code()
        if not db.scalar(select(Classroom.id).where(Classroom.code == code)):
            break
    token = secrets.token_urlsafe(32)
    room = Classroom(code=code, title=clean_name(body.title, "My class")[:120], teacher_token=hash_token(token))
    db.add(room)
    db.commit()
    return ClassroomCreated(code=room.code, title=room.title, teacher_token=token)  # shown once, stored hashed


@app.get("/api/classrooms/{code}", response_model=ClassroomInfo)
def classroom_info(code: str, db: Session = Depends(get_db)):
    room = get_classroom(code, db)
    return ClassroomInfo(code=room.code, title=room.title, current_scene=room.current_scene,
                         has_lesson=room.lesson is not None)


def lesson_text(lesson: LessonSchema) -> str:
    """The lesson as plain notes, so a class taught from a bare topic still has something for doubts to search."""
    parts = list(lesson.summary_notes)
    for sc in lesson.scenes:
        parts += [f"{sc.title}. {sc.story}", sc.analogy]
    return "\n\n".join(p for p in parts if p)


def build_lesson(db: Session, text: str, from_topic: bool = False):
    """Generate the lesson and embed the notes at the same time (two independent Gemini calls), and reuse a
    lesson already made from identical notes, so a repeat run or a second class with the same notes is instant.
    From a bare topic the notes are the lesson itself, so they are embedded after it is written."""
    key = cache.make_key("lesson", ai.ENGINE_VERSION, from_topic, text)
    with ThreadPoolExecutor(max_workers=2) as pool:
        embedding = None if from_topic else pool.submit(rag.embed_notes, text)
        hit = cache.get(db, key)
        if hit:
            lesson, engine = LessonSchema.model_validate(hit["lesson"]), hit["engine"]
        else:
            lesson, engine = ai.generate_lesson(text, from_topic)
            if engine != "demo":
                cache.put(db, key, {"lesson": lesson.model_dump(by_alias=True), "engine": engine})
        if from_topic:
            notes = lesson_text(lesson)
            return lesson, engine, notes, rag.embed_notes(notes)
        return lesson, engine, text, embedding.result()


@app.post("/api/classrooms/{code}/lesson", response_model=LessonOut)
def create_lesson(code: str, notes: str = Form(""), topic: str = Form("", max_length=120),
                  file: UploadFile | None = File(None),
                  x_teacher_token: str | None = Header(None), db: Session = Depends(get_db)):
    room = get_classroom(code, db)
    require_teacher(room, x_teacher_token)
    ratelimit.check("lesson", room.code)
    text = notes.strip()
    try:
        if file is not None and file.filename:
            data = file.file.read(MAX_BYTES + 1)  # never read more than the limit into memory
            text = (text + "\n\n" + extract_text(file.filename, data)).strip()
        from_topic = len(text) < 40 and len(topic.strip()) >= 3
        if from_topic:
            text = topic.strip()
        elif len(text) < 40:
            raise HTTPException(422, "Add a topic, a few sentences of notes, or upload a file.")
        lesson, engine, indexed, embedded = build_lesson(db, text, from_topic)
        chunks = rag.index_notes(db, room.id, indexed, embedded)
    except (NotesError, ai.AIError) as e:
        raise HTTPException(422, str(e)) from e
    if room.lesson:
        db.delete(room.lesson)
        db.flush()
    db.add(Lesson(classroom_id=room.id, topic=lesson.topic, content=lesson.model_dump(by_alias=True), engine=engine))
    room.current_scene = 0
    hub.reset_lost(db, room.id)
    db.commit()
    # Tell students already waiting in the room to load the new lesson (no polling needed).
    from_thread.run(hub.to_all, room.code, {"type": "lesson"})
    from_thread.run(hub.to_all, room.code, {"type": "scene", "index": 0})
    return LessonOut(code=room.code, engine=engine, lesson=lesson, chunks_indexed=chunks)


@app.get("/api/classrooms/{code}/lesson", response_model=LessonOut)
def get_lesson(code: str, response: Response, if_none_match: str | None = Header(None),
               db: Session = Depends(get_db)):
    """The lesson with an ETag: a student who reloads or reconnects gets a tiny 304 instead of the JSON."""
    room = get_classroom(code, db)
    if not room.lesson:
        raise HTTPException(404, "The teacher hasn't started a lesson yet.")
    etag = f'"lesson-{room.lesson.id}"'
    headers = {"ETag": etag, "Cache-Control": "no-cache"}
    if if_none_match == etag:
        return Response(status_code=304, headers=headers)
    response.headers.update(headers)
    return LessonOut(code=room.code, engine=room.lesson.engine,
                     lesson=LessonSchema.model_validate(room.lesson.content))


@app.post("/api/classrooms/{code}/ask", response_model=AskOut)
async def ask(code: str, body: AskIn):
    ratelimit.check("ask", code.upper())
    student = clean_name(body.student)

    def work():
        with SessionLocal() as db:
            room = get_classroom(code, db)
            key = cache.make_key("ask", room.id, room.lesson.id if room.lesson else 0, normalise(body.question))
            out = cache.get(db, key)
            if out is None:
                hits = rag.search(db, room.id, body.question)
                text = ai.answer(body.question, [c.text for c, _ in hits])
                sources = [Source(position=c.position, text=c.text[:300], score=s) for c, s in hits]
                out = AskOut(answer=text, sources=sources).model_dump()
                if hits:
                    cache.put(db, key, out)
            db.add(Doubt(classroom_id=room.id, student=student, question=body.question, answer=out["answer"],
                         sources=out["sources"]))
            db.commit()
            return room.code, AskOut.model_validate(out)

    try:
        room_code, out = await run_in_threadpool(work)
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
            key = cache.make_key("explain", room.lesson.id, body.scene, body.style)
            if hit := cache.get(db, key):
                return hit["text"], hit["engine"]
            sc = lesson.scenes[body.scene]
            hits = rag.search(db, room.id, f"{sc.title}. {sc.story}", k=3)
            text, engine = ai.explain(body.style, sc.title, sc.story, sc.analogy, [c.text for c, _ in hits])
            cache.put(db, key, {"text": text, "engine": engine})
            return text, engine

    try:
        text, engine = await run_in_threadpool(work)
    except ai.AIError as e:
        raise HTTPException(502, str(e)) from e
    return ExplainOut(style=body.style, text=text, engine=engine)


def _question_stats(db: Session, room: Classroom) -> list[dict]:
    """Every checkpoint question with its answer counts per option."""
    lesson = LessonSchema.model_validate(room.lesson.content)
    rows = db.execute(select(Answer.scene, Answer.question, Answer.choice, func.count())
                      .where(Answer.classroom_id == room.id)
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
def report(code: str, x_teacher_token: str | None = Header(None), db: Session = Depends(get_db)):
    room = get_classroom(code, db)
    require_teacher(room, x_teacher_token)
    rows = db.execute(select(Answer.student, func.count(), func.sum(case((Answer.correct, 1), else_=0)))
                      .where(Answer.classroom_id == room.id).group_by(Answer.student)).all()
    doubts = db.scalars(select(Doubt).where(Doubt.classroom_id == room.id).order_by(Doubt.created_at)).all()
    questions = _question_stats(db, room) if room.lesson else []
    return {"students": [{"name": n, "answered": a, "correct": int(c or 0)} for n, a, c in rows],
            "doubts": [{"student": d.student, "question": d.question, "answer": d.answer} for d in doubts],
            "questions": [{"scene": q["scene"], "question": q["question_index"], "counts": q["counts"]}
                          for q in questions],
            "lost": {str(k): v for k, v in hub.lost_counts(db, room.id).items()}}


@app.post("/api/classrooms/{code}/insights", response_model=InsightsOut)
async def insights(code: str, x_teacher_token: str | None = Header(None)):
    """GenAI: an after-class report built from quiz answers, doubts and 'I'm lost' signals."""
    ratelimit.check("insights", code.upper())

    def work():
        with SessionLocal() as db:
            room = get_classroom(code, db)
            require_teacher(room, x_teacher_token)
            if not room.lesson:
                raise HTTPException(404, "Generate a lesson first.")
            questions = _question_stats(db, room)
            doubts = db.scalars(select(Doubt.question).where(Doubt.classroom_id == room.id)
                                .order_by(Doubt.created_at)).all()
            students = db.scalar(select(func.count(func.distinct(Answer.student)))
                                 .where(Answer.classroom_id == room.id)) or 0
            lost = hub.lost_counts(db, room.id)
            result, engine = ai.class_insights(room.lesson.topic, questions, lost, list(doubts))
            answers = sum(sum(q["counts"]) for q in questions)
            right = sum(q["counts"][q["answer_index"]] for q in questions)
            return InsightsOut(engine=engine, accuracy=right / answers if answers else None, answers=answers,
                               students=students, insights=result)

    try:
        return await run_in_threadpool(work)
    except ai.AIError as e:
        raise HTTPException(502, str(e)) from e


@app.post("/api/classrooms/{code}/narration", response_model=NarrationOut)
async def narration(code: str, body: NarrationIn):
    """Story-mode narration for every scene. English comes straight from the lesson; Hindi is one cached
    Gemini translation per lesson, shared by the whole class."""

    def work():
        with SessionLocal() as db:
            room = get_classroom(code, db)
            if not room.lesson:
                raise HTTPException(404, "The teacher hasn't started a lesson yet.")
            lesson = LessonSchema.model_validate(room.lesson.content)
            english = [ai.narration_text(sc.title, sc.story, sc.analogy) for sc in lesson.scenes]
            if body.lang == "en":
                return NarrationOut(lang="en", engine="lesson", scenes=english)
            key = cache.make_key("narration", room.lesson.id, body.lang)
            if hit := cache.get(db, key):
                return NarrationOut.model_validate(hit)
            ratelimit.check("narration", room.code)
            scenes, engine = ai.translate(english, body.lang)
            out = NarrationOut(lang=body.lang, engine=engine, scenes=scenes)
            cache.put(db, key, out.model_dump())
            return out

    try:
        return await run_in_threadpool(work)
    except ai.AIError as e:
        raise HTTPException(422, str(e)) from e


@app.post("/api/classrooms/{code}/cue", response_model=CueOut)
async def cue(code: str, body: CueIn, x_teacher_token: str | None = Header(None)):
    """GenAI prompter: talking points, a question for the room and a likely misconception, for one scene.
    Teacher only; cached per lesson and scene."""

    def work():
        with SessionLocal() as db:
            room = get_classroom(code, db)
            require_teacher(room, x_teacher_token)
            if not room.lesson:
                raise HTTPException(404, "Generate a lesson first.")
            lesson = LessonSchema.model_validate(room.lesson.content)
            if body.scene >= len(lesson.scenes):
                raise HTTPException(422, "That scene doesn't exist.")
            key = cache.make_key("cue", room.lesson.id, body.scene)
            if hit := cache.get(db, key):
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
        return await run_in_threadpool(work)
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
            if hit := cache.get(db, key):
                return ChallengeOut.model_validate(hit)
            ratelimit.check("challenge", room.code)
            lesson = LessonSchema.model_validate(room.lesson.content)
            hits = rag.search(db, room.id, lesson.topic, k=4)
            questions, engine = ai.challenge(lesson, [c.text for c, _ in hits])
            out = ChallengeOut(engine=engine, questions=questions)
            cache.put(db, key, out.model_dump())
            return out

    try:
        return await run_in_threadpool(work)
    except ai.AIError as e:
        raise HTTPException(422, str(e)) from e


def _scene_stats(db: Session, room_id: int, scene: int, question: int) -> dict:
    rows = db.execute(select(Answer.choice, func.count()).where(
        Answer.classroom_id == room_id, Answer.scene == scene, Answer.question == question)
        .group_by(Answer.choice)).all()
    counts = [0, 0, 0, 0]
    for choice, n in rows:
        counts[choice] = n
    return {"type": "stats", "scene": scene, "question": question, "counts": counts}


@app.websocket("/ws/{code}")
async def live(ws: WebSocket, code: str, role: str = "student", name: str = "Student", token: str = ""):
    code, name = code.upper(), clean_name(name)
    role = "teacher" if role == "teacher" else "student"
    ip = client_ip(ws.headers, ws.client.host if ws.client else None)
    if not origin_allowed(ws.headers.get("origin")) or not ratelimit.allow("ws_connect_ip", ip):
        await ws.close(code=4429)
        return
    with SessionLocal() as db:
        room = db.scalar(select(Classroom).where(Classroom.code == code))
        if not room or (role == "teacher" and not token_matches(token, room.teacher_token)):
            await ws.close(code=4403)
            return
        room_id, current = room.id, room.current_scene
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
                await _handle(ws, code, room_id, role, name, json.loads(raw))
            except (KeyError, ValueError, TypeError, IndexError, AttributeError):
                continue  # one malformed message must not drop the live connection
    except WebSocketDisconnect:
        pass
    finally:
        await hub.leave(code, ws)


async def _handle(ws: WebSocket, code: str, room_id: int, role: str, name: str, msg: dict):
    """Apply one live message: teacher scene change, student checkpoint answer, or student 'I'm lost'."""
    kind = msg.get("type")
    if role == "teacher" and kind == "goto":
        index = int(msg.get("index", 0))
        if not 0 <= index < 50:  # a lesson has at most a handful of scenes
            return
        with SessionLocal() as db:
            db.get(Classroom, room_id).current_scene = index
            db.commit()
        await hub.to_all(code, {"type": "scene", "index": index})
    elif role == "student" and kind == "answer":
        scene, question, choice = int(msg["scene"]), int(msg["question"]), int(msg["choice"])
        if min(scene, question, choice) < 0 or choice > 3:
            return
        with SessionLocal() as db:
            lesson = LessonSchema.model_validate(db.get(Classroom, room_id).lesson.content)
            correct = lesson.scenes[scene].mcqs[question].answer_index == choice
            # Only the first answer counts: a refresh or a script can't stuff the live stats.
            db.execute(insert(Answer).values(classroom_id=room_id, student=name, scene=scene, question=question,
                                             choice=choice, correct=correct)
                       .on_conflict_do_nothing(constraint="uq_answer_once"))
            db.commit()
            first = db.execute(select(Answer.choice, Answer.correct).where(
                Answer.classroom_id == room_id, Answer.student == name, Answer.scene == scene,
                Answer.question == question)).one()
            stats = _scene_stats(db, room_id, scene, question)
        await ws.send_json({"type": "answer_result", "scene": scene, "question": question,
                            "choice": first.choice, "correct": first.correct})
        await hub.to_teachers(code, stats)
    elif role == "student" and kind == "lost":
        scene = int(msg["scene"])
        if 0 <= scene < 50:
            count = hub.mark_lost(room_id, scene, name, bool(msg.get("on", True)))
            await hub.to_teachers(code, {"type": "lost", "scene": scene, "count": count})
