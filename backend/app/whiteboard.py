"""The whiteboard: the teacher's ink, shared live and kept with the lesson, and "everyone draws" tasks.

Every sheet is 1200 x 900 units on every screen, so ink lands on the same spot of the picture for the whole class.
Changes arrive as strokes added and removed, are saved in Postgres, and are then sent to the class over the socket.
"""
import base64
import binascii
from datetime import timedelta

from anyio import from_thread
from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from . import ai, pools, ratelimit
from .accounts import current_user, student_identity
from .db import Classroom, DrawTask, InkPage, Lesson, NotePage, Sketch, User, get_db, now
from .deps import get_classroom, is_teacher, require_teacher
from .live import hub
from .schemas import (InkIn, InkOut, Lesson as LessonSchema, NotePageOut, SketchCheckIn, SketchCheckOut, SketchIn, SketchOut,
                      TaskIn, TaskOut, TaskPatch)
from .security import clean_name

router = APIRouter(prefix="/api/classrooms/{code}", tags=["whiteboard"])

MAX_STROKES, MAX_NUMBERS = 800, 60_000  # one page; far more than a full board, small enough to send to a phone
TASK_HOURS = 2  # a task the teacher forgot to close stops asking students to draw
MAX_IMAGE = 400_000  # bytes


def _lesson(room: Classroom) -> Lesson:
    if not room.lesson:
        raise HTTPException(404, "The teacher hasn't started a lesson yet.")
    return room.lesson


def _tell(send, code: str, message: dict) -> None:
    """Send a live message from a normal (threaded) endpoint."""
    from_thread.run(send, code, message)


@router.get("/ink", response_model=InkOut)
def get_ink(code: str, db: Session = Depends(get_db)):
    room = get_classroom(code, db)
    lesson = _lesson(room)
    rows = db.scalars(select(InkPage).where(InkPage.lesson_id == lesson.id).order_by(InkPage.page))
    return InkOut(lesson_id=lesson.id, page=room.board_page, pages={r.page: r.strokes for r in rows if r.strokes})


@router.post("/ink")
def change_ink(code: str, body: InkIn, x_teacher_token: str | None = Header(None),
               user: User | None = Depends(current_user), db: Session = Depends(get_db)):
    """Add and remove strokes on one page. Sending the same change twice is harmless, so a client can retry."""
    room = get_classroom(code, db)
    require_teacher(room, x_teacher_token, user)
    ratelimit.check("ink", room.code)
    lesson = _lesson(room)
    if body.lesson_id != lesson.id:
        raise HTTPException(409, "This class has moved to a new lesson.")
    db.execute(insert(InkPage).values(lesson_id=lesson.id, page=body.page, strokes=[])
               .on_conflict_do_nothing(constraint="uq_ink_page"))
    row = db.scalar(select(InkPage).where(InkPage.lesson_id == lesson.id, InkPage.page == body.page).with_for_update())
    gone = set(body.remove)
    kept = [s for s in row.strokes if s["id"] not in gone]
    have = {s["id"] for s in kept}
    kept += [s for s in body.dump()["add"] if s["id"] not in have]
    if len(kept) > MAX_STROKES or sum(len(s["p"]) for s in kept) > MAX_NUMBERS:
        raise HTTPException(422, "This page is full. Start a blank page.")
    row.strokes = kept
    db.commit()
    _tell(hub.to_all, room.code, {"type": "ink", **body.dump()})
    return {"strokes": len(kept)}


@router.get("/note-pages/{n}", response_model=NotePageOut)
def note_page(code: str, n: int, x_teacher_token: str | None = Header(None), user: User | None = Depends(current_user),
              db: Session = Depends(get_db)):
    """One page of the teacher's own notes. A student can open it only after the teacher has put it on the board."""
    room = get_classroom(code, db)
    page = db.scalar(select(NotePage).where(NotePage.lesson_id == _lesson(room).id, NotePage.n == n))
    if not page or not (page.shown or is_teacher(room, x_teacher_token, user)):
        raise HTTPException(404, "That page isn't on the board.")
    picture = f"data:{page.mime};base64,{base64.b64encode(page.picture).decode()}" if page.picture else ""
    return NotePageOut(n=n, lines=page.lines, picture=picture)


def _task_out(db: Session, task: DrawTask) -> dict:
    shown = db.get(Sketch, task.shown_id) if task.shown_id else None
    fresh = task.created_at > now() - timedelta(hours=TASK_HOURS)
    return {"id": task.id, "scene": task.scene, "prompt": task.prompt, "open": task.open and fresh,
            "shown": shown.strokes if shown else None}


def _sketch_out(row: Sketch) -> dict:
    return SketchOut(id=row.id, student=row.student, strokes=row.strokes).dump()


def _task(db: Session, room: Classroom, task_id: int) -> DrawTask:
    task = db.get(DrawTask, task_id)
    if not task or task.lesson_id != _lesson(room).id:
        raise HTTPException(404, "That drawing task isn't part of this lesson.")
    return task


@router.get("/draw-task", response_model=TaskOut | None)
def current_task(code: str, student: str = "", x_teacher_token: str | None = Header(None),
                 x_student_key: str | None = Header(None), user: User | None = Depends(current_user),
                 db: Session = Depends(get_db)):
    """The newest task of this lesson: with every sketch for the teacher, and with only their own for a student."""
    room = get_classroom(code, db)
    task = db.scalar(select(DrawTask).where(DrawTask.lesson_id == _lesson(room).id).order_by(DrawTask.id.desc()).limit(1))
    if not task:
        return None
    mine = select(Sketch).where(Sketch.task_id == task.id).order_by(Sketch.id)
    if not is_teacher(room, x_teacher_token, user):
        mine = mine.where(Sketch.student_id == student_identity(user, x_student_key, room.id, clean_name(student)))
    return {**_task_out(db, task), "sketches": [_sketch_out(s) for s in db.scalars(mine)]}


@router.post("/draw-task", response_model=TaskOut, status_code=201)
def start_task(code: str, body: TaskIn, x_teacher_token: str | None = Header(None),
               user: User | None = Depends(current_user), db: Session = Depends(get_db)):
    room = get_classroom(code, db)
    require_teacher(room, x_teacher_token, user)
    ratelimit.check("draw_task", room.code)
    task = DrawTask(lesson_id=_lesson(room).id, scene=body.scene, prompt=body.prompt, open=True)
    db.add(task)
    db.commit()
    out = _task_out(db, task)
    _tell(hub.to_all, room.code, {"type": "task", "task": out})
    return {**out, "sketches": []}


@router.post("/draw-task/{task_id}")
def change_task(code: str, task_id: int, body: TaskPatch, x_teacher_token: str | None = Header(None),
                user: User | None = Depends(current_user), db: Session = Depends(get_db)):
    """Stop or reopen the drawing, or show one sketch to everyone (without a name; 0 hides it)."""
    room = get_classroom(code, db)
    require_teacher(room, x_teacher_token, user)
    task = _task(db, room, task_id)
    if body.open is not None:
        task.open = body.open
    if body.show is not None:
        sketch = db.get(Sketch, body.show) if body.show else None
        if body.show and (not sketch or sketch.task_id != task.id):
            raise HTTPException(404, "That drawing isn't part of this task.")
        task.shown_id = sketch.id if sketch else None
    db.commit()
    out = _task_out(db, task)
    _tell(hub.to_all, room.code, {"type": "task", "task": out})
    return out


@router.post("/draw-task/{task_id}/sketch")
def save_sketch(code: str, task_id: int, body: SketchIn, x_student_key: str | None = Header(None),
                user: User | None = Depends(current_user), db: Session = Depends(get_db)):
    """A student's whole sheet, sent again whenever they pause. The teacher sees it at once."""
    room = get_classroom(code, db)
    name = user.name if user else clean_name(body.student)
    student_id = student_identity(user, x_student_key, room.id, name)
    ratelimit.check("sketch", student_id)
    ratelimit.check("sketch_class", room.code)
    task = _task(db, room, task_id)
    if not _task_out(db, task)["open"]:
        raise HTTPException(409, "Your teacher has stopped the drawing.")
    strokes = body.dump()["strokes"]
    if sum(len(s["p"]) for s in strokes) > MAX_NUMBERS // 2:
        raise HTTPException(422, "This sheet is full.")
    row_id = db.scalar(insert(Sketch).values(task_id=task.id, student_id=student_id, student=name, strokes=strokes)
                       .on_conflict_do_update(constraint="uq_sketch_once", set_={"strokes": strokes, "student": name})
                       .returning(Sketch.id))
    db.commit()
    _tell(hub.to_teachers, room.code, {"type": "sketch", "task": task.id,
                                       "sketch": {"id": row_id, "student": name, "strokes": strokes}})
    return {"id": row_id}


@router.post("/sketch-check", response_model=SketchCheckOut)
@pools.slow("answer")
def check_sketch(code: str, body: SketchCheckIn, db: Session = Depends(get_db)):
    """GenAI looks at one drawing and says what it got, what is missing and what to add next. Nothing is stored."""
    room = get_classroom(code, db)
    ratelimit.check("sketch_check", room.code)
    lesson = LessonSchema.model_validate(_lesson(room).content)
    if body.scene >= len(lesson.scenes):
        raise HTTPException(422, "That idea doesn't exist.")
    try:
        image = base64.b64decode(body.image, validate=True)
    except binascii.Error as e:
        raise HTTPException(422, "That isn't a picture.") from e
    if len(image) > MAX_IMAGE or not image.startswith(b"\xff\xd8\xff"):
        raise HTTPException(422, "That isn't a picture we can read.")
    db.close()  # don't hold a database connection while the AI looks
    try:
        result, engine = ai.check_sketch(lesson.scenes[body.scene], body.prompt, image)
    except ai.AIError as e:
        raise HTTPException(502, str(e)) from e
    return SketchCheckOut(engine=engine, **result.model_dump())
