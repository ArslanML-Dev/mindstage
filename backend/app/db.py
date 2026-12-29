"""Database engine, session and ORM models (PostgreSQL + pgvector)."""
from datetime import datetime, timezone

from pgvector.sqlalchemy import Vector
from sqlalchemy import JSON, BigInteger, DateTime, ForeignKey, Integer, LargeBinary, String, Text, UniqueConstraint, and_, create_engine, func, select
from sqlalchemy.orm import DeclarativeBase, Mapped, foreign, mapped_column, relationship, sessionmaker

from .config import EMBED_DIM, get_settings

# A small pool per instance: Neon's free tier caps connections, and the pooled (PgBouncer) URL multiplexes them.
engine = create_engine(get_settings().sqlalchemy_url, pool_pre_ping=True, pool_size=5, max_overflow=10,
                       pool_recycle=300, pool_timeout=10, connect_args={"connect_timeout": 10})
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def release(db) -> None:
    """Give the connection back to the pool before waiting on the AI. There are 15 for the whole server, and an AI
    answer can take 20 seconds: a class asking together would otherwise lock everyone else out. The session takes a
    connection again at its next query."""
    db.commit()


def now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class User(Base):
    """An account. Passwords and recovery codes are stored only as hashes (see accounts.py)."""
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    name: Mapped[str] = mapped_column(String(40))
    role: Mapped[str] = mapped_column(String(8))  # teacher or student: which page opens first, not what is allowed
    password_hash: Mapped[str] = mapped_column(String(200))
    recovery_hash: Mapped[str] = mapped_column(String(64))
    # Two-step sign-in (twostep.py). The secret has to be readable to check a code; it is useless without the password.
    totp_secret: Mapped[str | None] = mapped_column(String(200))  # encrypted, see vault.py
    totp_on: Mapped[bool] = mapped_column(default=False)
    totp_step: Mapped[int] = mapped_column(BigInteger, default=0)  # the last code used, so it can't be used twice
    backup_codes: Mapped[list] = mapped_column(JSON, default=list)  # SHA-256 hashes; each works once
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class UserSession(Base):
    """One signed-in browser. Deleting the row signs it out."""
    __tablename__ = "sessions"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    prev_hash: Mapped[str | None] = mapped_column(String(64), index=True)  # the token before this one
    rotated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    confirmed: Mapped[bool] = mapped_column(default=True)  # the browser has used the newest token
    device: Mapped[str] = mapped_column(String(60), default="Unknown device")  # "Chrome on Android"
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    last_seen: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class AuditLog(Base):
    """What happened to accounts. Rows are chained and can't be edited (see audit.py). No link to users on purpose:
    the row stays when the account goes."""
    __tablename__ = "audit_log"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    user_id: Mapped[int | None] = mapped_column(Integer, index=True)
    event: Mapped[str] = mapped_column(String(30))
    detail: Mapped[str] = mapped_column(String(80))
    prev_hash: Mapped[str] = mapped_column(String(64))
    hash: Mapped[str] = mapped_column(String(64))


class AccessToken(Base):
    """A 15-minute pass for API calls and the live socket, issued to a session."""
    __tablename__ = "access_tokens"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("sessions.id", ondelete="CASCADE"), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Classroom(Base):
    __tablename__ = "classrooms"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(8), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(120))
    teacher_token: Mapped[str] = mapped_column(String(64))  # SHA-256 hash of the token, never the token
    owner_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)  # null: made without an account
    current_scene: Mapped[int] = mapped_column(Integer, default=0)
    request_id: Mapped[str | None] = mapped_column(String(64), unique=True)  # hash of the Idempotency-Key that made it
    board_page: Mapped[str] = mapped_column(String(4), default="")  # the blank page on show, or "" for the lesson
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Lesson(Base):
    __tablename__ = "lessons"
    id: Mapped[int] = mapped_column(primary_key=True)
    classroom_id: Mapped[int] = mapped_column(ForeignKey("classrooms.id", ondelete="CASCADE"), index=True)
    topic: Mapped[str] = mapped_column(String(120))
    content: Mapped[dict] = mapped_column(JSON)  # validated LessonOut
    engine: Mapped[str] = mapped_column(String(40))
    # Set while the later scenes are still being written. A time, not a flag, so a restart can't leave it on forever.
    writing_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


# The live lesson is the class's newest one; earlier lessons stay so students can still revise them.
_newest = Lesson.__table__.alias("newest")
Classroom.lesson = relationship(Lesson, uselist=False, viewonly=True, primaryjoin=and_(
    Classroom.id == foreign(Lesson.classroom_id),
    Lesson.id == select(func.max(_newest.c.id)).where(_newest.c.classroom_id == Lesson.classroom_id)
    .correlate(Lesson.__table__).scalar_subquery()))


class NoteChunk(Base):
    """A slice of the teacher's notes plus its embedding, used for RAG ('ask your notes')."""
    __tablename__ = "note_chunks"
    id: Mapped[int] = mapped_column(primary_key=True)
    classroom_id: Mapped[int] = mapped_column(ForeignKey("classrooms.id", ondelete="CASCADE"), index=True)
    position: Mapped[int] = mapped_column(Integer)
    text: Mapped[str] = mapped_column(Text)
    embedding: Mapped[list[float]] = mapped_column(Vector(EMBED_DIM))


class Answer(Base):
    """One checkpoint answer. Only a student's first answer to a question counts."""
    __tablename__ = "answers"
    __table_args__ = (UniqueConstraint("lesson_id", "student_id", "scene", "question", name="uq_answer_once"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    classroom_id: Mapped[int] = mapped_column(ForeignKey("classrooms.id", ondelete="CASCADE"), index=True)
    lesson_id: Mapped[int | None] = mapped_column(ForeignKey("lessons.id", ondelete="CASCADE"))
    student_id: Mapped[str] = mapped_column(String(64))  # see security.student_id_for
    student: Mapped[str] = mapped_column(String(40))
    scene: Mapped[int] = mapped_column(Integer)
    question: Mapped[int] = mapped_column(Integer)
    choice: Mapped[int] = mapped_column(Integer)
    correct: Mapped[bool]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Doubt(Base):
    __tablename__ = "doubts"
    id: Mapped[int] = mapped_column(primary_key=True)
    classroom_id: Mapped[int] = mapped_column(ForeignKey("classrooms.id", ondelete="CASCADE"), index=True)
    lesson_id: Mapped[int | None] = mapped_column(ForeignKey("lessons.id", ondelete="CASCADE"), index=True)
    student_id: Mapped[str] = mapped_column(String(64), index=True)  # see security.student_id_for
    student: Mapped[str] = mapped_column(String(40))
    question: Mapped[str] = mapped_column(Text)
    answer: Mapped[str] = mapped_column(Text)
    sources: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class LostSignal(Base):
    """A student's live "I'm lost" tap on a scene. Stored in Postgres so it survives restarts and is
    shared by every server instance."""
    __tablename__ = "lost_signals"
    __table_args__ = (UniqueConstraint("lesson_id", "scene", "student_id", name="uq_lost_signal"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    classroom_id: Mapped[int] = mapped_column(ForeignKey("classrooms.id", ondelete="CASCADE"), index=True)
    scene: Mapped[int] = mapped_column(Integer)
    lesson_id: Mapped[int | None] = mapped_column(ForeignKey("lessons.id", ondelete="CASCADE"))
    student_id: Mapped[str] = mapped_column(String(64))  # see security.student_id_for
    student: Mapped[str] = mapped_column(String(40))


class Review(Base):
    """One revision answer. Rows are only ever added: boxes and due dates are worked out by replaying them."""
    __tablename__ = "reviews"
    id: Mapped[int] = mapped_column(primary_key=True)
    lesson_id: Mapped[int] = mapped_column(ForeignKey("lessons.id", ondelete="CASCADE"), index=True)
    student_id: Mapped[str] = mapped_column(String(64), index=True)
    student: Mapped[str] = mapped_column(String(40))
    scene: Mapped[int] = mapped_column(Integer)
    question: Mapped[int] = mapped_column(Integer)
    correct: Mapped[bool]
    request_id: Mapped[str | None] = mapped_column(String(64), unique=True)  # hash of the Idempotency-Key that sent it
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class InkPage(Base):
    """The teacher's ink on one page: "s0".. sit on top of that idea's picture, "w1".. are blank pages."""
    __tablename__ = "ink_pages"
    __table_args__ = (UniqueConstraint("lesson_id", "page", name="uq_ink_page"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    lesson_id: Mapped[int] = mapped_column(ForeignKey("lessons.id", ondelete="CASCADE"))
    page: Mapped[str] = mapped_column(String(4))
    strokes: Mapped[list] = mapped_column(JSON)  # validated Stroke objects


class NotePage(Base):
    """One page of the teacher's own notes, for the whiteboard: lines of text or a picture. Students get it once it was shown."""
    __tablename__ = "note_pages"
    __table_args__ = (UniqueConstraint("lesson_id", "n", name="uq_note_page"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    lesson_id: Mapped[int] = mapped_column(ForeignKey("lessons.id", ondelete="CASCADE"))
    n: Mapped[int] = mapped_column(Integer)  # from 1; its ink is on the page "n1"
    lines: Mapped[list] = mapped_column(JSON, default=list)
    picture: Mapped[bytes | None] = mapped_column(LargeBinary)
    mime: Mapped[str] = mapped_column(String(20), default="")
    shown: Mapped[bool] = mapped_column(default=False)


class DrawTask(Base):
    """Something the whole class draws at the same time, each on their own sheet."""
    __tablename__ = "draw_tasks"
    id: Mapped[int] = mapped_column(primary_key=True)
    lesson_id: Mapped[int] = mapped_column(ForeignKey("lessons.id", ondelete="CASCADE"), index=True)
    scene: Mapped[int] = mapped_column(Integer)
    prompt: Mapped[str] = mapped_column(String(160))
    open: Mapped[bool]
    shown_id: Mapped[int | None] = mapped_column(Integer)  # the sketch on show to everyone
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Sketch(Base):
    """One student's sheet for one task."""
    __tablename__ = "sketches"
    __table_args__ = (UniqueConstraint("task_id", "student_id", name="uq_sketch_once"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    task_id: Mapped[int] = mapped_column(ForeignKey("draw_tasks.id", ondelete="CASCADE"))
    student_id: Mapped[str] = mapped_column(String(64), index=True)
    student: Mapped[str] = mapped_column(String(40))
    strokes: Mapped[list] = mapped_column(JSON)


class Mark(Base):
    """The mark a teacher gave one student for one lesson, out of 10. A row exists only once the teacher has saved it."""
    __tablename__ = "marks"
    __table_args__ = (UniqueConstraint("lesson_id", "student_id", name="uq_mark_once"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    lesson_id: Mapped[int] = mapped_column(ForeignKey("lessons.id", ondelete="CASCADE"))
    student_id: Mapped[str] = mapped_column(String(64), index=True)
    student: Mapped[str] = mapped_column(String(40))
    mark: Mapped[float]
    note: Mapped[str] = mapped_column(String(200), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class AICache(Base):
    """Shared cache of AI responses (re-explanations, doubt answers, translations), keyed by a SHA-256."""
    __tablename__ = "ai_cache"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    value: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
