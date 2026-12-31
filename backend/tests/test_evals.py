"""The evaluation set must stay honest: every labelled sentence is really in the notes and findable in one chunk."""
from collections import Counter

from app.rag import chunk_text
from evals.retrieval import ANSWERABLE, bm25, gold, notes, questions, score


def test_every_evidence_sentence_is_whole_in_a_chunk():
    for q in questions():
        if q["evidence"]:
            assert all(gold(q, chunk_text(notes(q["notes"])))), q["id"]
        assert bool(q["expect"]) == (q["kind"] in ANSWERABLE), q["id"]


def test_ids_and_questions_are_unique():
    rows = questions()
    assert max(Counter(q["id"] for q in rows).values()) == 1
    assert max(Counter(q["question"] for q in rows).values()) == 1


def test_score():
    assert score([5, 2, 9, 1], [{2, 3}]) == {"recall": 1.0, "rr": 0.5, "hit1": 0.0}
    assert score([5, 2, 9, 1, 7], [{2}, {7}])["recall"] == 0.5
    assert score([5, 6], [{1}]) == {"recall": 0.0, "rr": 0.0, "hit1": 0.0}


def test_keyword_search_finds_an_exact_phrase():
    chunks = chunk_text(notes("history"))
    assert "Enfield" in chunks[bm25(chunks, "Enfield rifle cartridges")[0]]


def test_the_published_numbers_come_from_the_saved_answers():
    from evals.report import main
    out = main()
    assert out["retrieval"]["mindstage"]["all"] == {"n": 84, "recall": 0.97, "rr": 0.895, "hit1": 0.833}
    assert out["answers"]["correct"] == 80 and not out["answers"]["fact_check_disagrees"]
