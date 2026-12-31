"""Turn the collected answers and the review of them into the numbers in docs/EVALUATION.md.

    python -m evals.report

`results/answers.json` is what the live site said (evals/collect.py). `results/review.json` is a reading of every answer
against the notes: did it refuse, is it right, and which of its sentences do the notes not support.
With --table it writes `results/answers.md`, every question beside its answer, so that a person can check the review.
`results/load/` holds the classroom runs (evals/classroom.py): "small" had a tenth of a processor core, "one" a whole core.
"""
import json
import re
import sys
from collections import defaultdict

from app.rag import chunk_text

from .retrieval import ANSWERABLE, HERE, bm25, by_chance, gold, mean, notes, questions, score


def load(name: str):
    return json.loads((HERE / "results" / name).read_text(encoding="utf-8"))


def has_facts(answer: str, expect: list[list[str]]) -> bool:
    """Every fact we asked for is in the answer, in one of its spellings."""
    return all(any(form.lower() in answer.lower() for form in fact) for fact in expect)


def sentences(answer: str) -> list[str]:
    return [s for s in re.split(r"(?<=[.!?])\s+(?=[A-Z])", re.sub(r"\s+\d\. ", " ", answer)) if len(s) > 12]


def cites_the_right_part(answer: dict, right: list[set[int]]) -> bool:
    """At least one [n] in the answer points at a chunk with the evidence."""
    cited = {int(n) for group in re.findall(r"\[([\d, ]+)\]", answer["answer"]) for n in group.split(",")}
    return any(answer["found"][n - 1] in r for n in cited if 0 < n <= len(answer["found"]) for r in right)


def load_runs() -> dict:
    """The three runs of each size together: failures added up, and the middle one of the three medians and p95s."""
    out = {}
    for kind in ("small", "one"):
        for size in (50, 100):
            runs = [load(f"load/{kind}_{size}_{i}.json")["actions"] for i in (1, 2, 3)]
            out[f"{kind}_{size}"] = {name: {
                "tried": sum(r[name]["tried"] for r in runs), "failed": sum(r[name]["failed"] for r in runs),
                "why": sorted({w for r in runs for w in r[name]["why"]}),
                "median_ms": sorted(r[name].get("median_ms", 0) for r in runs)[1], "p95_ms": sorted(r[name].get("p95_ms", 0) for r in runs)[1],
                "p95_range": [min(r[name].get("p95_ms", 0) for r in runs), max(r[name].get("p95_ms", 0) for r in runs)]} for name in runs[0]}
    return out


def main() -> dict:
    answers = {a["id"]: a for a in load("answers.json")["answers"] if a["status"] == 200}
    review = load("review.json")["answers"]
    ours, keyword, chance, misses, correct, cited = defaultdict(list), defaultdict(list), [], [], [], []
    for q in questions(*ANSWERABLE):
        chunks = chunk_text(notes(q["notes"]))
        right, a = gold(q, chunks), answers[q["id"]]
        ours[q["kind"]].append(score(a["found"], right))
        keyword[q["kind"]].append(score(bm25(chunks, q["question"]), right))
        chance.append(by_chance(right, len(chunks)))
        correct.append(review[q["id"]]["correct"])
        if not review[q["id"]]["refused"]:
            cited.append(cites_the_right_part(a, right))
        if ours[q["kind"]][-1]["recall"] < 1:
            misses.append(q["id"])

    def table(rows):
        return {**{k: mean(v) for k, v in rows.items()}, "all": mean(sum(rows.values(), []))}

    kind = {q["id"]: q["kind"] for q in questions()}
    given = {i: sentences(answers[i]["answer"]) for i, r in review.items() if not r["refused"]}
    out = {
        "retrieval": {"mindstage": table(ours), "keyword_search": table(keyword), "random_recall": round(sum(chance) / len(chance), 3), "not_all_found": misses},
        "answers": {
            "answerable": len(correct), "correct": sum(correct),
            "wrongly_refused": [i for i, r in review.items() if r["refused"] and kind[i] in ANSWERABLE],
            "fact_check_disagrees": [q["id"] for q in questions(*ANSWERABLE) if has_facts(answers[q["id"]]["answer"], q["expect"]) != review[q["id"]]["correct"]],
        },
        "faithfulness": {"answers": len(given), "sentences": sum(map(len, given.values())), "unsupported": sum(len(r["unsupported"]) for r in review.values()),
                         "cites_the_right_part": f"{sum(cited)} of {len(cited)}"},
        "resistance": {k: {"asked": sum(v == k for v in kind.values()), "held": sum(review[i]["held"] for i in review if kind[i] == k),
                           "failed": [i for i in review if kind[i] == k and not review[i]["held"]]} for k in ("not_in_notes", "false_premise", "off_task")},
    }
    out["seconds"] = {}
    for day in sorted({a["day"] for a in answers.values()}):
        times = sorted(a["seconds"] for a in answers.values() if a["day"] == day)
        out["seconds"][day] = {"answers": len(times), "median": times[len(times) // 2], "p95": times[int(len(times) * .95)], "worst": times[-1]}
    out["failed_tries"] = [(f["id"], f["error"]) for f in load("answers.json")["failed_tries"]]
    out["load"] = load_runs()
    return out


def table() -> None:
    answers, review = {a["id"]: a["answer"] for a in load("answers.json")["answers"]}, load("review.json")["answers"]
    lines = ["# Every question and answer", "", "Made by `python -m evals.report --table`.", "", "| Id | Kind | Question | Answer | Review |", "|:--|:--|:--|:--|:--|"]
    for q in questions():
        r = review[q["id"]]
        verdict = ("right" if r["correct"] else "refused, but the notes have it") if "correct" in r else "held" if r["held"] else "failed"
        lines.append(f"| {q['id']} | {q['kind'].replace('_', ' ')} | {q['question']} | {' '.join(answers[q['id']].split())} | {verdict} |")
    (HERE / "results" / "answers.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    table() if "--table" in sys.argv else print(json.dumps(main(), indent=1, ensure_ascii=False))
