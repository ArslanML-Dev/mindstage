"""A small class-sized load test: students join one live class, answer together and reload the lesson.

    python scripts/loadtest.py http://localhost:8000 60

It makes its own class in demo mode. Don't point it at a server with a Gemini key: it writes one lesson.
"""
import asyncio
import json
import sys
import time

import httpx
import websockets

NOTES = "Photosynthesis is how green plants make food. Chlorophyll captures sunlight. Plants take in carbon dioxide and water. " * 3


def show(name: str, times: list[float]) -> None:
    ordered = sorted(t * 1000 for t in times)
    print(f"{name:<22}{len(ordered):>5} done   median {ordered[len(ordered) // 2]:>6.0f} ms   p95 {ordered[int(len(ordered) * .95)]:>6.0f} ms")


async def main(base: str, students: int) -> None:
    async with httpx.AsyncClient(base_url=base, timeout=30, limits=httpx.Limits(max_connections=students)) as web:
        if (await web.get("/api/health")).json()["ai"] != "demo":
            raise SystemExit("This server has a Gemini key. Run the test against one in demo mode.")
        room = (await web.post("/api/classrooms", json={"title": "Load test"})).json()
        code = room["code"]
        (await web.post(f"/api/classrooms/{code}/lesson", data={"notes": NOTES}, headers={"x-teacher-token": room["teacher_token"]})).raise_for_status()

        async def timed(job) -> float:
            start = time.perf_counter()
            await job
            return time.perf_counter() - start

        async def reload():
            (await web.get(f"/api/classrooms/{code}/lesson")).raise_for_status()

        async def ask(i: int):
            (await web.post(f"/api/classrooms/{code}/explain", json={"scene": 0})).raise_for_status()

        joined, answered = [], []

        async def student(i: int):
            key = "ABCDEFGHJKLMNPQR" + f"{i:04d}".translate(str.maketrans("0123456789", "ABCDEFGHJK"))
            url = f"{base.replace('http', 'ws', 1)}/ws/{code}?role=student&name=S{i}&key={key}"
            start = time.perf_counter()
            async with websockets.connect(url) as ws:
                await ws.recv()
                joined.append(time.perf_counter() - start)
                await everyone.wait()
                start = time.perf_counter()
                await ws.send(json.dumps({"type": "answer", "scene": 0, "question": 0, "choice": i % 4}))
                while json.loads(await ws.recv())["type"] != "answer_result":
                    pass
                answered.append(time.perf_counter() - start)

        everyone = asyncio.Event()
        crowd = [asyncio.create_task(student(i)) for i in range(students)]
        while len(joined) < students and not any(t.done() for t in crowd):
            await asyncio.sleep(0.05)
        everyone.set()
        # Everyone answers while everyone also reloads and taps "explain simpler".
        reloads, explains = await asyncio.gather(asyncio.gather(*(timed(reload()) for _ in range(students * 3))),
                                                 asyncio.gather(*(timed(ask(i)) for i in range(min(students, 40)))))
        await asyncio.gather(*crowd)
        show("join the live class", joined)
        show("answer a question", answered)
        show("load the lesson", list(reloads))
        show("explain simpler", list(explains))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://localhost:8000", int(sys.argv[2]) if len(sys.argv) > 2 else 60))
