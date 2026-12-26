"""Finding a class and checking who may change it. Shared by every router."""
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .accounts import owns
from .db import Classroom, User
from .security import token_matches


def get_classroom(code: str, db: Session) -> Classroom:
    room = db.scalar(select(Classroom).where(Classroom.code == code.upper()))
    if not room:
        raise HTTPException(404, "No class with that code.")
    return room


def is_teacher(room: Classroom, token: str | None, user: User | None) -> bool:
    """The account that owns the class, or, for a class made without an account, whoever holds its key."""
    return owns(user, room) or token_matches(token, room.teacher_token)


def require_teacher(room: Classroom, token: str | None, user: User | None):
    if not is_teacher(room, token, user):
        raise HTTPException(403, "Only the teacher can do this.")
