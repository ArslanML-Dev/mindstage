"""Scores for "did the search find the right part of the notes?", plus two simple searches to compare with.

    python -m evals.retrieval            # keyword search and random picks, no key or network needed

A chunk counts as right when it contains the whole evidence sentence. Two-part questions have two evidence sentences.
"""
import json
import math
import re
from collections import Counter
from pathlib import Path

from app.rag import TOP_K, chunk_text

HERE = Path(__file__).parent


def questions(*kinds: str) -> list[dict]:
    rows = json.loads((HERE / "questions.json").read_text(encoding="utf-8"))
    return [q for q in rows if not kinds or q["kind"] in kinds]


ANSWERABLE = ("direct", "own_words", "hindi", "two_part")


def notes(name: str) -> str:
    return (HERE / "notes" / f"{name}.md").read_text(encoding="utf-8").strip()


def flat(text: str) -> str:
    return re.sub(r"\s+", " ", text)


def gold(question: dict, chunks: list[str]) -> list[set[int]]:
    """For each evidence sentence, the chunks that contain all of it (two, where chunks overlap)."""
    return [{i for i, c in enumerate(chunks) if flat(e) in c} for e in question["evidence"]]


def score(found: list[int], right: list[set[int]], k: int = TOP_K) -> dict:
    """recall: share of the evidence sentences that are in the first k chunks. rr: 1 / place of the first right chunk."""
    top = found[:k]
    first = next((i for i, c in enumerate(top, 1) if any(c in r for r in right)), None)
    return {"recall": sum(bool(r & set(top)) for r in right) / len(right), "rr": 1 / first if first else 0.0,
            "hit1": float(first == 1)}


def mean(rows: list[dict]) -> dict:
    return {"n": len(rows), **{f: round(sum(r[f] for r in rows) / len(rows), 3) for f in ("recall", "rr", "hit1")}}


def words(text: str) -> list[str]:
    return re.findall(r"\w+", text.lower())


def bm25(chunks: list[str], question: str, k1: float = 1.5, b: float = 0.75) -> list[int]:
    """Plain keyword search: every chunk, best first."""
    docs = [Counter(words(c)) for c in chunks]
    sizes = [sum(d.values()) for d in docs]
    average = sum(sizes) / len(sizes)

    def value(i: int) -> float:
        total = 0.0
        for w in words(question):
            df = sum(w in d for d in docs)
            if tf := docs[i][w]:
                total += math.log(1 + (len(docs) - df + .5) / (df + .5)) * tf * (k1 + 1) / (tf + k1 * (1 - b + b * sizes[i] / average))
        return total

    return sorted(range(len(chunks)), key=lambda i: -value(i))


def by_chance(right: list[set[int]], size: int, k: int = TOP_K) -> float:
    """Recall@k of picking k chunks at random, worked out exactly."""
    return sum(1 - math.comb(size - len(r), k) / math.comb(size, k) for r in right) / len(right)


def main() -> None:
    rows, chance = {}, []
    for q in questions(*ANSWERABLE):
        chunks = chunk_text(notes(q["notes"]))
        right = gold(q, chunks)
        rows.setdefault(q["kind"], []).append(score(bm25(chunks, q["question"]), right))
        chance.append(by_chance(right, len(chunks)))
    print("keyword search", json.dumps({**{k: mean(v) for k, v in rows.items()}, "all": mean(sum(rows.values(), []))}, indent=1))
    print("random picks, recall", round(sum(chance) / len(chance), 3))


if __name__ == "__main__":
    main()
