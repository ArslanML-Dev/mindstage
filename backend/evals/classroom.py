"""One class of N students for a minute and a half: does the live lesson keep up, and what fails?

    python -m evals.classroom http://localhost:8000 100 out.json

Only for a private copy in demo mode (see docs/EVALUATION.md); it refuses a server with a Gemini key. What the students do:
they join over 10 seconds, the teacher moves through three scenes, everyone answers each checkpoint within 8 seconds, some
tap "I'm lost", "explain" or ask a doubt. Then three hard moments: all answer in the same second, all lose the internet and
come back within 3 seconds, and all send a different doubt within 5 seconds.
"""
import asyncio
import json
import random
import sys
import time
from collections import Counter, defaultdict

import httpx
import websockets

from .retrieval import notes, questions

SCENE_SECONDS = 15


class Log:
    """Every action: how long it took, or why it failed."""
    def __init__(self):
        self.times, self.failed = defaultdict(list), defaultdict(Counter)

    async def run(self, name: str, job, limit: float = 45):
        start = time.perf_counter()
        try:
            out = await asyncio.wait_for(job, limit)
        except Exception as e:
            why = str(e.response.status_code) if isinstance(e, httpx.HTTPStatusError) else type(e).__name__
            self.failed[name][why] += 1
            return None
        self.times[name].append(time.perf_counter() - start)
        return out

    def table(self) -> dict:
        out = {}
        for name in [*self.times, *(n for n in self.failed if n not in self.times)]:
            ms = sorted(t * 1000 for t in self.times[name])
            tried = len(ms) + sum(self.failed[name].values())
            out[name] = {"tried": tried, "failed": tried - len(ms), "why": dict(self.failed[name]),
                         **({"median_ms": round(ms[len(ms) // 2]), "p95_ms": round(ms[min(int(len(ms) * .95), len(ms) - 1)]),
                             "worst_ms": round(ms[-1])} if ms else {})}
        return out


class Student:
    def __init__(self, i: int, base: str, code: str, web: httpx.AsyncClient, log: Log):
        self.name, self.code, self.web, self.log = f"S{i:03}", code, web, log
        self.url = f"{base.replace('http', 'ws', 1)}/ws/{code}?role=student&name={self.name}&key=evalstudentkey{i:06}"
        self.ws, self.reader, self.waiting, self.scene_at = None, None, {}, {}

    async def get(self, path: str):
        return (await self.web.get(f"/api/classrooms/{self.code}{path}")).raise_for_status()

    async def post(self, path: str, body: dict):
        return (await self.web.post(f"/api/classrooms/{self.code}{path}", json=body)).raise_for_status()

    async def connect(self):
        self.ws = await websockets.connect(self.url, open_timeout=45)
        await self.ws.recv()
        self.reader = asyncio.create_task(self.read())

    async def read(self):
        try:
            async for raw in self.ws:
                m = json.loads(raw)
                if m["type"] == "scene":
                    self.scene_at[m["index"]] = time.perf_counter()
                elif m["type"] == "answer_result" and (f := self.waiting.pop((m["scene"], m["question"]), None)):
                    f.set_result(m)
        except websockets.ConnectionClosed:
            pass

    async def join(self):
        await self.log.run("open the lesson", self.get("/lesson"))
        await self.log.run("join the live class", self.connect())

    async def answer(self, scene: int, question: int, choice: int):
        self.waiting[scene, question] = done = asyncio.get_running_loop().create_future()
        await self.ws.send(json.dumps({"type": "answer", "scene": scene, "question": question, "choice": choice}))
        return await done

    async def rejoin(self):
        self.ws.transport.abort()
        await asyncio.sleep(random.random() * 3)
        await self.log.run("come back after the internet drops", self.back())

    async def back(self):
        await self.get("/lesson")
        await self.connect()


async def main(base: str, size: int) -> dict:
    random.seed(size)
    log, doubts = Log(), [q["question"] for q in questions() if q["notes"] == "biology"]
    async with httpx.AsyncClient(base_url=base, timeout=45, limits=httpx.Limits(max_connections=size, max_keepalive_connections=size)) as web:
        if (await web.get("/api/health")).json()["ai"] != "demo":
            raise SystemExit("This server has a Gemini key. Use a private copy in demo mode.")
        room = (await web.post("/api/classrooms", json={"title": "Load test"})).raise_for_status().json()
        code, token = room["code"], room["teacher_token"]
        lesson = (await web.post(f"/api/classrooms/{code}/lesson", data={"notes": notes("biology")}, headers={"x-teacher-token": token})).raise_for_status().json()["lesson"]
        checks = [(s, q) for s, scene in enumerate(lesson["scenes"]) for q in range(len(scene["mcqs"]))]
        teacher = await websockets.connect(f"{base.replace('http', 'ws', 1)}/ws/{code}?role=teacher&token={token}")
        drain = asyncio.create_task(asyncio.wait([asyncio.create_task(_drain(teacher))]))
        crowd = [Student(i, base, code, web, log) for i in range(size)]

        async def late(seconds: float, job):
            await asyncio.sleep(random.random() * seconds)
            return await job()

        def doubt(s: Student, n: int):  # every doubt is a new question, so no answer comes from the cache
            return lambda: log.run("ask a doubt", s.post("/ask", {"student": s.name, "question": f"{doubts[n % len(doubts)]} ({s.name}, {n})"}))

        await asyncio.gather(*(late(10, s.join) for s in crowd))
        crowd = [s for s in crowd if s.ws]

        async def one(s: Student, scene: int, q: int):
            jobs = [late(8, lambda: log.run("answer a checkpoint", s.answer(scene, q, random.randrange(4))))]
            dice = random.random()
            if dice < .10:
                jobs.append(late(10, lambda: s.ws.send(json.dumps({"type": "lost", "scene": scene, "on": True}))))
            elif dice < .25:
                style = random.choice(["simpler", "example", "exam"])
                jobs.append(late(10, lambda: log.run("explain it again", s.post("/explain", {"scene": scene, "style": style}))))
            elif dice < .35:
                jobs.append(late(10, doubt(s, scene)))
            await asyncio.gather(*jobs, return_exceptions=True)

        async def show(scene: int):
            sent = time.perf_counter()
            for s in crowd:
                s.scene_at.pop(scene, None)
            await teacher.send(json.dumps({"type": "goto", "index": scene}))
            for _ in range(100):
                if all(scene in s.scene_at for s in crowd):
                    break
                await asyncio.sleep(.1)
            for s in crowd:
                if scene in s.scene_at:
                    log.times["see the next scene"].append(s.scene_at[scene] - sent)
                else:
                    log.failed["see the next scene"]["not within 10 s"] += 1

        *lessons, burst = checks[:4]
        for scene, q in lessons:
            start = time.perf_counter()
            await show(scene)
            await asyncio.gather(*(one(s, scene, q) for s in crowd))
            await asyncio.sleep(max(0, SCENE_SECONDS - (time.perf_counter() - start)))
        await asyncio.gather(*(late(1, lambda s=s: log.run("all answer in one second", s.answer(*burst, random.randrange(4)))) for s in crowd))
        await asyncio.gather(*(s.rejoin() for s in crowd))

        def ask_now(s: Student, n: int):
            return lambda: log.run("all ask a different doubt in 5 s", s.post("/ask", {"student": s.name, "question": f"{doubts[n % len(doubts)]} ({s.name}, burst)"}))

        await asyncio.gather(*(late(5, ask_now(s, i)) for i, s in enumerate(crowd)))
        for s in crowd:
            s.reader.cancel()
            s.ws.transport.abort()
        teacher.transport.abort()
        drain.cancel()
    return {"students": size, "actions": log.table()}


async def _drain(ws):
    try:
        async for _ in ws:
            pass
    except websockets.ConnectionClosed:
        pass


if __name__ == "__main__":
    result = asyncio.run(main(sys.argv[1].rstrip("/"), int(sys.argv[2])))
    text = json.dumps(result, indent=1)
    if len(sys.argv) > 3:
        open(sys.argv[3], "w").write(text + "\n")
    print(text)
