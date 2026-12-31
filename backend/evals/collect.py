"""Ask a running MindStage every question in the set, one at a time, and keep what came back.

    python -m evals.collect https://mindstage-api.onrender.com evals/results/answers.json

It makes one class per set of notes (3 lessons) and asks 126 questions, so it uses about 3 lesson calls, 130 embedding
calls and 126 short answers of the server's Gemini allowance. It waits between questions and stops when the AI says it
is over its limit; run it again and it carries on where it stopped. The class codes are kept, the teacher tokens are not.
"""
import json
import sys
import time
from pathlib import Path

import httpx

from .retrieval import notes, questions

PAUSE = 4.0  # seconds between questions: about 12 a minute, far under what one real class may send


def main(base: str, out: Path, only: int = 0) -> None:
    state = json.loads(out.read_text(encoding="utf-8")) if out.exists() else {"server": base, "started": time.strftime("%Y-%m-%dT%H:%MZ", time.gmtime()), "classes": {}, "answers": []}
    done = {a["id"] for a in state["answers"] if a["status"] == 200}
    state["answers"] = [a for a in state["answers"] if a["status"] == 200]

    def save():
        out.write_text(json.dumps(state, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    with httpx.Client(base_url=base, timeout=180) as web:
        for name in {q["notes"]: 0 for q in questions()}:
            if name in state["classes"]:
                continue
            room = web.post("/api/classrooms", json={"title": f"Accuracy test: {name}"}).raise_for_status().json()
            start = time.perf_counter()
            r = web.post(f"/api/classrooms/{room['code']}/lesson", data={"notes": notes(name)},
                         headers={"x-teacher-token": room["teacher_token"]})
            if r.status_code != 200:
                raise SystemExit(f"lesson for {name}: {r.status_code} {r.text[:200]}")
            state["classes"][name] = {"code": room["code"], "engine": r.json()["engine"], "chunks": r.json()["chunks_indexed"],
                                      "lesson_seconds": round(time.perf_counter() - start, 1)}
            print(name, state["classes"][name])
            save()
        for q in [q for q in questions() if q["id"] not in done][:only or None]:
            start = time.perf_counter()
            r = web.post(f"/api/classrooms/{state['classes'][q['notes']]['code']}/ask", json={"student": "Test", "question": q["question"]})
            row = {"id": q["id"], "day": time.strftime("%Y-%m-%d", time.gmtime()), "status": r.status_code, "seconds": round(time.perf_counter() - start, 2)}
            if r.status_code == 200:
                body = r.json()
                row |= {"answer": body["answer"], "found": [s["position"] for s in body["sources"]], "scores": [s["score"] for s in body["sources"]]}
            else:
                row["error"] = r.text[:200]
            state["answers"].append(row)
            state.setdefault("failed_tries", [])
            if r.status_code != 200:
                state["failed_tries"].append({k: row[k] for k in ("id", "day", "status", "seconds", "error")})
            save()
            print(row["id"], row["status"], row["seconds"], flush=True)
            if "limit" in row.get("error", ""):
                raise SystemExit("The AI is over its limit. Run this again later; it carries on from here.")
            time.sleep(PAUSE)


if __name__ == "__main__":
    main(sys.argv[1].rstrip("/"), Path(sys.argv[2]), int(sys.argv[3]) if len(sys.argv) > 3 else 0)
