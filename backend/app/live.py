"""Live classroom sync over WebSockets: one room per class code, teacher + students.

What lives where (so the API stays stateless apart from open sockets):
- Postgres: the current scene, answers, doubts and "I'm lost" signals. A restart or a second
  instance loses nothing.
- This process: only the open sockets of the people connected to it. To run several instances,
  route each class code to one instance (sticky by code) or fan messages out over Redis pub/sub;
  see docs/SYSTEM_DESIGN.md.
"""
import asyncio
from collections import defaultdict

from fastapi import WebSocket
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert

from .db import Lesson, LostSignal, SessionLocal

MAX_PER_ROOM = 300  # sockets in one class on one instance; more is a flood, not a class


class Room:
    def __init__(self):
        self.teachers: set[WebSocket] = set()
        self.students: dict[WebSocket, str] = {}


class LiveHub:
    def __init__(self):
        self.rooms: dict[str, Room] = defaultdict(Room)
        self.lock = asyncio.Lock()

    def is_full(self, code: str) -> bool:
        room = self.rooms.get(code)
        return bool(room) and len(room.teachers) + len(room.students) >= MAX_PER_ROOM

    @staticmethod
    def mark_lost(classroom_id: int, scene: int, student_id: str, name: str, lost: bool) -> int:
        """Record or clear one student's 'I'm lost' for a scene; returns how many are lost there now."""
        with SessionLocal() as db:
            lesson_id = db.scalar(select(func.max(Lesson.id)).where(Lesson.classroom_id == classroom_id))
            if lesson_id is None:
                return 0
            if lost:
                db.execute(insert(LostSignal).values(classroom_id=classroom_id, lesson_id=lesson_id, scene=scene,
                                                     student_id=student_id, student=name)
                           .on_conflict_do_nothing(constraint="uq_lost_signal"))
            else:
                db.execute(delete(LostSignal).where(LostSignal.lesson_id == lesson_id, LostSignal.scene == scene,
                                                    LostSignal.student_id == student_id))
            db.commit()
            return db.scalar(select(func.count()).where(LostSignal.lesson_id == lesson_id,
                                                        LostSignal.scene == scene)) or 0

    @staticmethod
    def lost_counts(db, lesson_id: int) -> dict[int, int]:
        """How many students are lost on each scene (scenes with nobody lost are left out)."""
        rows = db.execute(select(LostSignal.scene, func.count()).where(LostSignal.lesson_id == lesson_id)
                          .group_by(LostSignal.scene)).all()
        return {scene: n for scene, n in rows if n}

    async def join(self, code: str, ws: WebSocket, role: str, name: str = ""):
        async with self.lock:
            room = self.rooms[code]
            if role == "teacher":
                room.teachers.add(ws)
            else:
                room.students[ws] = name
        await self.presence(code)

    async def leave(self, code: str, ws: WebSocket):
        async with self.lock:
            room = self.rooms.get(code)
            if not room:
                return
            room.teachers.discard(ws)
            room.students.pop(ws, None)
            if not room.teachers and not room.students:
                self.rooms.pop(code, None)
        await self.presence(code)

    async def _send(self, targets, message: dict):
        for ws in list(targets):
            try:
                await ws.send_json(message)
            except Exception:
                pass  # a dropped socket is removed by its own disconnect handler

    async def to_all(self, code: str, message: dict):
        room = self.rooms.get(code)
        if room:
            await self._send([*room.teachers, *room.students], message)

    async def to_teachers(self, code: str, message: dict):
        room = self.rooms.get(code)
        if room:
            await self._send(room.teachers, message)

    async def presence(self, code: str):
        room = self.rooms.get(code)
        if room:
            await self.to_teachers(code, {"type": "presence", "students": sorted(room.students.values())})


hub = LiveHub()
