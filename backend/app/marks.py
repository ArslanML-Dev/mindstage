"""What each student did in a lesson, and the mark the teacher gives them.

A mark is only ever suggested, and by one fixed rule for everyone, not by AI: the same work always gets the same
number, and the teacher can see how it was reached. Tapping "I'm lost", asking questions and drawing are shown but
never change it, so asking for help costs nothing. A mark exists only once the teacher saves it. Then that student
sees it, and nobody else in the class does.
"""
import math
from collections import defaultdict
from datetime import timedelta

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from . import ratelimit
from .accounts import current_user
from .db import Answer, Classroom, Doubt, DrawTask, Lesson, LostSignal, Mark, Review, Sketch, User, get_db, now
from .deps import get_classroom, require_teacher
from .progress import Attempt, _attempts
from .schemas import (Lesson as LessonSchema, MarkLesson, MarkRow, MarksIn, MarksOut, MyMark, StudentWork, WorkAnswer,
                      WorkDrawing)
from .security import hash_token

router = APIRouter(prefix="/api/classrooms/{code}/marks", tags=["marks"])

OUT_OF = 10
LATER = timedelta(hours=12)  # right again a few minutes after seeing the answer isn't knowing it yet


def was_fixed(attempts: list[Attempt]) -> bool:
    """Wrong at first, and right the last time, at least 12 hours after the last wrong answer."""
    wrong = [a.at for a in attempts if not a.correct]
    return not attempts[0].correct and attempts[-1].correct and attempts[-1].at - wrong[-1] >= LATER


def suggest(right: int, fixed: int, answered: int, questions: int) -> float | None:
    """Right the first time counts 1, fixed later counts a half, out of the questions the student answered. Nothing is
    suggested when they answered fewer than half: they may have been away, and that is the teacher's call."""
    if not answered or answered * 2 < questions:
        return None
    return math.floor((right + fixed / 2) / answered * OUT_OF * 2 + 0.5) / 2


def _ref(lesson_id: int, student_id: str) -> str:
    """Names one student on one lesson's page without giving away the id that links their lessons."""
    return hash_token(f"{lesson_id}:{student_id}")[:16]


def _open(code: str, lesson_id: int | None, token: str | None, user: User | None, db: Session) -> tuple[Classroom, Lesson]:
    room = get_classroom(code, db)
    require_teacher(room, token, user)
    row = db.get(Lesson, lesson_id) if lesson_id else room.lesson
    if not row or row.classroom_id != room.id:
        raise HTTPException(404, "That lesson isn't part of this class." if lesson_id else "This class has no lesson yet.")
    return room, row


def _rows(db: Session, row: Lesson, lesson: LessonSchema) -> dict[str, MarkRow]:
    """student_id -> what they did. Someone who joined and did nothing left no trace, so they aren't here."""
    questions = sum(len(s.mcqs) for s in lesson.scenes)
    seen: dict[str, dict] = defaultdict(lambda: {"answered": 0, "right": 0, "fixed": 0, "lost": 0, "asked": 0, "drawings": 0,
                                                 "last": None})
    for (sid, _, scene, question), attempts in _attempts(db, Answer.lesson_id == row.id, Review.lesson_id == row.id).items():
        if scene >= len(lesson.scenes) or question >= len(lesson.scenes[scene].mcqs):
            continue
        s = seen[sid]
        s["answered"] += 1
        s["right"] += attempts[0].correct
        s["fixed"] += was_fixed(attempts)
        s["last"] = max(filter(None, (s["last"], attempts[-1].at)))
    names: dict[str, str] = {}
    for key, query in (
            ("lost", select(LostSignal.student_id, LostSignal.student).where(LostSignal.lesson_id == row.id)),
            ("asked", select(Doubt.student_id, Doubt.student).where(Doubt.lesson_id == row.id)),
            ("drawings", select(Sketch.student_id, Sketch.student).join(DrawTask, DrawTask.id == Sketch.task_id)
                .where(DrawTask.lesson_id == row.id))):
        for sid, name in db.execute(query):
            seen[sid][key] += 1
            names[sid] = name
    marks = {m.student_id: m for m in db.scalars(select(Mark).where(Mark.lesson_id == row.id))}
    names.update({sid: m.student for sid, m in marks.items()})
    for model in (Review, Answer):  # the class answer's name wins: it is the one the teacher saw
        names.update(db.execute(select(model.student_id, model.student).where(model.lesson_id == row.id)
                                .order_by(model.id)).tuples().all())
    out = {}
    for sid in seen.keys() | marks.keys():
        if sid.startswith("gone:"):  # deleted their progress
            continue
        s, m = seen[sid], marks.get(sid)
        out[sid] = MarkRow(ref=_ref(row.id, sid), name=names.get(sid) or "Student", answered=s["answered"], right=s["right"],
                           fixed=s["fixed"], lost=s["lost"], asked=s["asked"], drawings=s["drawings"], last_answer=s["last"],
                           suggested=suggest(s["right"], s["fixed"], s["answered"], questions),
                           mark=m.mark if m else None, note=m.note if m else "")
    return out


def _page(db: Session, room: Classroom, row: Lesson) -> MarksOut:
    lesson = LessonSchema.model_validate(row.content)
    lessons = db.execute(select(Lesson.id, Lesson.topic, Lesson.created_at).where(Lesson.classroom_id == room.id)
                         .order_by(Lesson.id.desc()).limit(100)).all()
    return MarksOut(title=room.title, lesson_id=row.id, topic=lesson.topic, out_of=OUT_OF,
                    questions=sum(len(s.mcqs) for s in lesson.scenes),
                    lessons=[MarkLesson(id=i, topic=t, taught_at=at) for i, t, at in lessons],
                    students=sorted(_rows(db, row, lesson).values(), key=lambda r: (r.name.lower(), r.ref)))


@router.get("", response_model=MarksOut)
def get_marks(code: str, lesson_id: int | None = None, x_teacher_token: str | None = Header(None),
              user: User | None = Depends(current_user), db: Session = Depends(get_db)):
    """Everyone who did something in one lesson (the newest unless asked), what they did, and their mark."""
    room, row = _open(code, lesson_id, x_teacher_token, user, db)
    return _page(db, room, row)


@router.post("", response_model=MarksOut)
def save_marks(code: str, body: MarksIn, x_teacher_token: str | None = Header(None),
               user: User | None = Depends(current_user), db: Session = Depends(get_db)):
    """Give, change or take back marks. Sending the same marks twice is harmless."""
    room, row = _open(code, body.lesson_id, x_teacher_token, user, db)
    ratelimit.check("marks", room.code)
    students = {r.ref: (sid, r.name) for sid, r in _rows(db, row, LessonSchema.model_validate(row.content)).items()}
    for m in body.marks:
        if m.ref not in students:
            raise HTTPException(404, "One of these students isn't in this lesson any more. Reload the page.")
        sid, name = students[m.ref]
        if m.mark is None:
            db.execute(delete(Mark).where(Mark.lesson_id == row.id, Mark.student_id == sid))
            continue
        new = {"mark": m.mark, "note": m.note, "student": name, "created_at": now()}
        db.execute(insert(Mark).values(lesson_id=row.id, student_id=sid, **new)
                   .on_conflict_do_update(constraint="uq_mark_once", set_=new))
    db.commit()
    return _page(db, room, row)


@router.get("/{ref}", response_model=StudentWork)
def student_work(code: str, ref: str, lesson_id: int, x_teacher_token: str | None = Header(None),
                 user: User | None = Depends(current_user), db: Session = Depends(get_db)):
    """One student's work in one lesson: each answer, what they asked, where they were lost and what they drew."""
    _, row = _open(code, lesson_id, x_teacher_token, user, db)
    lesson = LessonSchema.model_validate(row.content)
    sid = next((s for s, r in _rows(db, row, lesson).items() if r.ref == ref), None)
    if not sid:
        raise HTTPException(404, "That student isn't in this lesson.")
    log = _attempts(db, (Answer.lesson_id == row.id) & (Answer.student_id == sid),
                    (Review.lesson_id == row.id) & (Review.student_id == sid))
    chosen = {(s, q): c for s, q, c in db.execute(select(Answer.scene, Answer.question, Answer.choice).where(
        Answer.lesson_id == row.id, Answer.student_id == sid))}
    answers = []
    for si, scene in enumerate(lesson.scenes):
        for qi, mcq in enumerate(scene.mcqs):
            attempts, choice = log.get((sid, row.id, si, qi)), chosen.get((si, qi))
            answers.append(WorkAnswer(
                concept=scene.title, question=mcq.question, answer=mcq.options[mcq.answer_index],
                chosen=mcq.options[choice] if choice is not None and 0 <= choice < len(mcq.options) else "",
                result="none" if not attempts else "right" if attempts[0].correct else "fixed" if was_fixed(attempts) else "wrong",
                tries=len(attempts or [])))
    lost = db.scalars(select(LostSignal.scene).where(LostSignal.lesson_id == row.id, LostSignal.student_id == sid)
                      .order_by(LostSignal.scene))
    drawings = db.execute(select(DrawTask.prompt, Sketch.strokes).join(Sketch, Sketch.task_id == DrawTask.id)
                          .where(DrawTask.lesson_id == row.id, Sketch.student_id == sid).order_by(DrawTask.id))
    return StudentWork(
        answers=answers, lost=[lesson.scenes[s].title for s in lost if s < len(lesson.scenes)],
        asked=list(db.scalars(select(Doubt.question).where(Doubt.lesson_id == row.id, Doubt.student_id == sid)
                              .order_by(Doubt.id).limit(50))),
        drawings=[WorkDrawing(prompt=p, strokes=s) for p, s in drawings])


def marks_of(db: Session, student_id: str) -> list[MyMark]:
    """The marks one student was given, newest first, for their own page."""
    rows = db.execute(select(Mark, Lesson.topic, Classroom.title).join(Lesson, Lesson.id == Mark.lesson_id)
                      .join(Classroom, Classroom.id == Lesson.classroom_id).where(Mark.student_id == student_id)
                      .order_by(Lesson.id.desc()).limit(100)).all()
    return [MyMark(title=title, topic=topic, mark=m.mark, out_of=OUT_OF, note=m.note, given_at=m.created_at)
            for m, topic, title in rows]
