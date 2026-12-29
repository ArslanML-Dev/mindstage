"""The learning loop: what a student should revise next, and who needs help across a teacher's classes.

Nothing here is an AI guess. Class answers and revision answers are kept as a plain log of attempts, and every
number (box, due date, accuracy, status) is worked out from that log when it is asked for.
"""
import math
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from .db import Answer, Classroom, Lesson, LostSignal, Review, now
from .schemas import (MCQ, ClassTopic, LessonProgress, OverviewOut, PlanCard, ProgressOut, StudentConcept,
                      StudentRow, TaughtLesson, TopicRow)
from .schemas import Lesson as LessonSchema

BOX_DAYS = [0, 1, 3, 7, 16]  # Leitner boxes: days until a card in each box comes back
SOLID_BOX = 3
PLAN_SIZE = 10      # one sitting; the rest waits
MIN_SIGNALS = 3     # fewer answers than this say nothing about a topic or a student
MAX_LESSONS = 60    # newest lessons read for one overview


@dataclass
class Attempt:
    at: datetime
    correct: bool
    in_class: bool = False


@dataclass
class CardState:
    box: int = 0
    due: datetime | None = None  # None: due now


def replay(attempts: list[Attempt], lost: bool = False) -> CardState:
    """Work out a card's Leitner box from its attempts, oldest first.

    Wrong: back to box 0, due now. Right when due: one box up, so a longer gap. Right before it was due: no
    change, because answering the same card five times in a row isn't remembering it for a week.
    A right answer on a scene the student marked "I'm lost" may be a guess, so it still starts in box 0."""
    card = CardState()
    for i, a in enumerate(attempts):
        if not a.correct:
            card.box = 0
        elif i == 0:
            card.box = 0 if lost else 1
        elif card.due is None or a.at >= card.due:
            card.box = min(card.box + 1, len(BOX_DAYS) - 1)
        else:
            continue
        card.due = a.at + timedelta(days=BOX_DAYS[card.box])
    return card


def smoothed(right: int, total: int) -> float:
    """Share right with one imaginary right and one wrong added, so 1 of 1 isn't 100% and 0 of 1 isn't 0%."""
    return (right + 1) / (total + 2)


def student_status(right: int, cards: int, lost: int) -> str:
    """right: cards whose latest attempt was right. An "I'm lost" tap counts as one more miss."""
    signals = cards + lost
    if signals < MIN_SIGNALS:
        return "early"
    score = smoothed(right, signals)
    return "help" if score < 0.5 else "watch" if score < 0.7 else "ok"


def _attempts(db: Session, where_answers, where_reviews) -> dict[tuple, list[Attempt]]:
    """(student_id, lesson_id, scene, question) -> attempts in time order, class answer first."""
    log: dict[tuple, list[Attempt]] = defaultdict(list)
    for model, where in ((Answer, where_answers), (Review, where_reviews)):
        rows = db.execute(select(model.student_id, model.lesson_id, model.scene, model.question, model.created_at,
                                 model.correct).where(where, model.lesson_id.is_not(None))).all()
        for sid, lid, scene, question, at, correct in rows:
            log[(sid, lid, scene, question)].append(Attempt(at, correct, in_class=model is Answer))
    for attempts in log.values():
        attempts.sort(key=lambda a: a.at)
    return log


def days_until_back(db: Session, student_id: str, lesson_id: int, scene: int, question: int) -> int:
    """Whole days until one card returns (0: it is due now)."""
    def one(model):
        return ((model.student_id == student_id) & (model.lesson_id == lesson_id) & (model.scene == scene)
                & (model.question == question))
    lost = db.scalar(select(LostSignal.id).where(LostSignal.student_id == student_id,
                                                 LostSignal.lesson_id == lesson_id, LostSignal.scene == scene))
    attempts = next(iter(_attempts(db, one(Answer), one(Review)).values()), [])
    due = replay(attempts, lost is not None).due
    return max(0, math.ceil((due - now()) / timedelta(days=1))) if due else 0


def student_progress(db: Session, student_id: str) -> ProgressOut:
    """One student's plan and progress over every lesson they answered in, whichever class it was."""
    log = _attempts(db, Answer.student_id == student_id, Review.student_id == student_id)
    lost = {(lid, scene) for lid, scene in db.execute(select(LostSignal.lesson_id, LostSignal.scene).where(
        LostSignal.student_id == student_id, LostSignal.lesson_id.is_not(None)))}
    lesson_ids = {k[1] for k in log} | {lid for lid, _ in lost}
    rows = db.execute(select(Lesson, Classroom.code, Classroom.title).join(Classroom, Classroom.id == Lesson.classroom_id)
                      .where(Lesson.id.in_(lesson_ids)).order_by(Lesson.id)).all()
    current = now()
    plan: list[tuple[int, datetime, PlanCard]] = []
    waiting: list[datetime] = []
    concepts, lessons = [], []
    for row, code, title in rows:
        lesson = LessonSchema.model_validate(row.content)
        first_right = now_right = answered = 0
        for si, scene in enumerate(lesson.scenes):
            is_lost, boxes, missed = (row.id, si) in lost, [], False
            for qi, mcq in enumerate(scene.mcqs):
                attempts = log.get((student_id, row.id, si, qi), [])
                if not attempts and not is_lost:
                    continue
                state = replay(attempts, is_lost)
                boxes.append(state.box)
                if attempts:
                    answered += 1
                    first_right += attempts[0].correct
                    now_right += attempts[-1].correct
                missed = missed or any(not a.correct for a in attempts)
                if state.due and state.due > current:
                    waiting.append(state.due)
                    continue
                last_wrong = bool(attempts) and not attempts[-1].correct
                reason = "missed" if last_wrong else "lost" if is_lost and state.box == 0 else "due"
                plan.append((state.box, state.due or current, PlanCard(
                    code=code, lesson_id=row.id, topic=lesson.topic, scene=si, question=qi, concept=scene.title,
                    reason=reason, box=state.box, mcq=MCQ.model_validate(mcq), story=scene.story,
                    analogy=scene.analogy, visual=scene.visual)))
            if boxes:
                low = min(boxes)
                concepts.append(StudentConcept(
                    concept=scene.title, topic=lesson.topic, code=code, missed=missed, lost=is_lost, visual=scene.visual,
                    status="shaky" if low == 0 else "solid" if low >= SOLID_BOX else "building"))
        if answered:
            lessons.append(LessonProgress(code=code, title=title, topic=lesson.topic, taught_at=row.created_at,
                                          questions=answered, first_right=first_right, now_right=now_right))
    plan.sort(key=lambda p: (p[0], p[1]))
    order = {"shaky": 0, "building": 1, "solid": 2}
    concepts.sort(key=lambda c: order[c.status])
    return ProgressOut(name=latest_name(db, student_id), due=[c for _, _, c in plan[:PLAN_SIZE]], due_total=len(plan),
                       next_due=min(waiting, default=None), concepts=concepts, lessons=lessons)


def latest_name(db: Session, student_id: str) -> str:
    for model in (Answer, Review, LostSignal):
        name = db.scalar(select(model.student).where(model.student_id == student_id).order_by(model.id.desc()).limit(1))
        if name:
            return name
    return ""


def teacher_overview(db: Session, rooms: list[Classroom]) -> OverviewOut:
    """Weak topics and students who need help, over every class the teacher proved they own.
    A fixed number of queries however many classes there are."""
    room_by_id = {r.id: r for r in rooms}
    rows = db.scalars(select(Lesson).where(Lesson.classroom_id.in_(room_by_id)).order_by(Lesson.id.desc())
                      .limit(MAX_LESSONS)).all()
    lessons = {row.id: (row, LessonSchema.model_validate(row.content)) for row in reversed(rows)}
    log = _attempts(db, Answer.lesson_id.in_(lessons), Review.lesson_id.in_(lessons))
    lost = db.execute(select(LostSignal.student_id, LostSignal.lesson_id, LostSignal.scene, LostSignal.student)
                      .where(LostSignal.lesson_id.in_(lessons))).all()

    names = {sid: name for sid, _, _, name in lost}
    for model in (Review, Answer):  # the class answer's name wins: it is the one the teacher saw
        names.update(db.execute(select(model.student_id, model.student).where(model.lesson_id.in_(lessons))
                                .order_by(model.id)).tuples().all())

    # concept -> class -> counts. The same topic taught to 9A and 9B has the same scene titles, so it lines up.
    topics: dict[tuple, dict] = {}
    students: dict[str, dict] = defaultdict(lambda: {"lessons": set(), "class_n": 0, "class_right": 0, "cards": 0,
                                                     "right": 0, "lost": 0, "revised": 0, "weak": []})
    per_lesson = {lid: {"students": set(), "n": 0, "right": 0, "revised": 0, "after": 0} for lid in lessons}

    def topic_of(lid: int, scene: int):
        row, lesson = lessons[lid]
        if scene >= len(lesson.scenes):
            return None
        concept = lesson.scenes[scene].title
        t = topics.setdefault((lesson.topic.lower(), concept.lower()), {
            "concept": concept, "topic": lesson.topic, "visual": lesson.scenes[scene].visual, "revised": 0, "after": 0, "before": 0,
            "classes": defaultdict(lambda: {"n": 0, "right": 0, "lost": 0})})
        return t, t["classes"][row.classroom_id]

    for (sid, lid, scene, _q), attempts in log.items():
        if not (found := topic_of(lid, scene)):
            continue
        t, cls = found
        s, pl = students[sid], per_lesson[lid]
        first, last = attempts[0], attempts[-1]
        s["lessons"].add(lid)
        s["cards"] += 1
        s["right"] += last.correct
        if not last.correct and t["concept"] not in s["weak"]:
            s["weak"].append(t["concept"])
        if first.in_class:
            cls["n"] += 1
            cls["right"] += first.correct
            s["class_n"] += 1
            s["class_right"] += first.correct
            pl["students"].add(sid)
            pl["n"] += 1
            pl["right"] += first.correct
        if not last.in_class:
            s["revised"] += 1
            if first.in_class:  # before and after are compared over the same cards only
                t["revised"] += 1
                t["before"] += first.correct
                t["after"] += last.correct
                pl["revised"] += 1
                pl["after"] += last.correct - first.correct
    for sid, lid, scene, _name in lost:
        if found := topic_of(lid, scene):
            t, cls = found
            cls["lost"] += 1
            s = students[sid]
            s["lost"] += 1
            s["lessons"].add(lid)
            if t["concept"] not in s["weak"]:
                s["weak"].append(t["concept"])

    return OverviewOut(
        classes=len(rooms), lessons=[
            TaughtLesson(code=room_by_id[row.classroom_id].code, lesson_id=row.id, title=room_by_id[row.classroom_id].title,
                         topic=lesson.topic, taught_at=row.created_at, students=len(p["students"]), answers=p["n"],
                         first_right=p["right"], now_right=p["right"] + p["after"], revised=p["revised"])
            for lid, (row, lesson) in lessons.items() if (p := per_lesson[lid])["n"]],
        topics=_weak_topics(topics, room_by_id), students=_student_rows(students, names))


def _weak_topics(topics: dict, rooms: dict[int, Classroom]) -> list[TopicRow]:
    ranked = []
    for t in topics.values():
        n = sum(c["n"] for c in t["classes"].values())
        right = sum(c["right"] for c in t["classes"].values())
        lost = sum(c["lost"] for c in t["classes"].values())
        score = smoothed(right, n + lost)
        if n + lost < MIN_SIGNALS or score >= 0.7:
            continue
        ranked.append((score, TopicRow(
            concept=t["concept"], topic=t["topic"], visual=t["visual"], answers=n, right=right, lost=lost, revised=t["revised"],
            before=t["before"], after=t["after"],
            classes=[ClassTopic(code=rooms[rid].code, title=rooms[rid].title, answers=c["n"], right=c["right"],
                                lost=c["lost"]) for rid, c in t["classes"].items()])))
    ranked.sort(key=lambda r: r[0])
    return [row for _, row in ranked[:12]]


def _student_rows(students: dict, names: dict[str, str]) -> list[StudentRow]:
    out = []
    for sid, s in students.items():
        out.append((smoothed(s["right"], s["cards"] + s["lost"]), StudentRow(
            name=names.get(sid) or "Student", status=student_status(s["right"], s["cards"], s["lost"]),
            lessons=len(s["lessons"]), answered=s["class_n"], right=s["class_right"], cards=s["cards"],
            now_right=s["right"], lost=s["lost"], revised=s["revised"], weak=s["weak"][:3])))
    order = {"help": 0, "watch": 1, "early": 2, "ok": 3}
    out.sort(key=lambda r: (order[r[1].status], r[0], r[1].name.lower()))
    return [row for _, row in out[:300]]
