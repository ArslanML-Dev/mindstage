import copy
import json

import pytest
from pydantic import ValidationError

from app.ai import DEMO_LESSON, parse_lesson
from app.rag import chunk_text
from app.schemas import Lesson, is_safe_formula


def test_demo_lesson_is_valid():
    lesson = Lesson.model_validate(DEMO_LESSON)
    assert len(lesson.scenes) == 6
    assert {s.visual.type for s in lesson.scenes} == {"drawing", "keyfacts", "slider", "chart", "cycle", "compare"}


def test_parse_lesson_accepts_code_fenced_json():
    raw = "```json\n" + json.dumps(DEMO_LESSON) + "\n```"
    assert parse_lesson(raw).topic.startswith("Photosynthesis")


@pytest.mark.parametrize("formula,ok", [
    ("100*(1-Math.exp(-x/25))", True), ("Math.sin(x*Math.PI/180)*10", True),
    ("alert(1)", False), ("x; fetch('/')", False), ("", False)])
def test_formula_whitelist(formula, ok):
    assert is_safe_formula(formula) is ok


def test_unsafe_formula_rejects_lesson():
    bad = copy.deepcopy(DEMO_LESSON)
    bad["scenes"][2]["visual"]["formula"] = "window.location='//evil'"
    with pytest.raises(ValidationError):
        Lesson.model_validate(bad)


def test_chart_needs_matching_labels_and_values():
    bad = copy.deepcopy(DEMO_LESSON)
    bad["scenes"][5]["visual"]["values"] = [1, 2, 3]
    with pytest.raises(ValidationError):
        Lesson.model_validate(bad)


def test_flowchart_drops_edges_to_unknown_nodes():
    data = copy.deepcopy(DEMO_LESSON)
    data["scenes"][0]["visual"] = {
        "type": "flowchart", "nodes": [{"id": "sun", "label": "Sunlight"}, {"id": "leaf", "label": "Leaf"}],
        "edges": [{"from": "sun", "to": "leaf"}, {"from": "sun", "to": "ghost"}]}
    lesson = Lesson.model_validate(data)
    assert [e.target for e in lesson.scenes[0].visual.edges] == ["leaf"]


def _drawing(parts):
    data = copy.deepcopy(DEMO_LESSON)
    data["scenes"][1] = {**data["scenes"][1], "story": "A wall holds the cell. The nucleus runs it.", "visual": {"type": "drawing", "parts": parts}}
    return json.dumps(data)


CIRCLE = {"kind": "circle", "points": [[50, 50]], "r": 20}


def test_ai_drawing_loses_only_the_shapes_that_cannot_be_drawn():
    raw = _drawing([{"name": "wall", "shapes": [CIRCLE, {"kind": "blob", "points": [[1, 1]]}]}, {"name": "nucleus", "shapes": [CIRCLE]},
                    {"name": "empty", "shapes": [{"kind": "area", "points": [[1, 1]]}]}])
    parts = parse_lesson(raw).scenes[1].visual.parts
    assert [(p.name, len(p.shapes)) for p in parts] == [("wall", 1), ("nucleus", 1)]


def test_a_picture_that_keeps_failing_becomes_key_facts_on_the_last_try():
    raw = _drawing([{"name": "wall", "shapes": [CIRCLE]}])
    with pytest.raises(ValidationError):
        parse_lesson(raw)
    assert [f.text for f in parse_lesson(raw, last_try=True).scenes[1].visual.facts] == ["A wall holds the cell.", "The nucleus runs it."]


def test_a_retry_tells_the_model_what_was_wrong(monkeypatch):
    from types import SimpleNamespace
    from app import ai
    replies, prompts = [_drawing([{"name": "wall", "shapes": [CIRCLE]}]), json.dumps(DEMO_LESSON)], []

    def answer(model, contents, config):
        prompts.append(contents)
        return SimpleNamespace(text=replies.pop(0))
    monkeypatch.setattr(ai, "get_settings", lambda: SimpleNamespace(ai_enabled=True, gemini_model="m"))
    monkeypatch.setattr(ai, "_client", lambda *a: SimpleNamespace(models=SimpleNamespace(generate_content=answer)))
    assert ai.generate_lesson("notes")[0].topic.startswith("Photosynthesis")
    assert "rejected" not in prompts[0] and "at least 2 items" in prompts[1]


def test_chunks_overlap():
    words = [f"w{i}" for i in range(300)]
    chunks = chunk_text(" ".join(words), size=120, overlap=30)
    assert len(chunks) == 3
    assert chunks[1].split()[0] == "w90"  # second window starts 90 words in
    assert chunks[-1].split()[-1] == "w299"


def test_retired_model_falls_back_and_errors_are_readable():
    import pytest
    from google.genai import errors
    from app import ai

    def gone(model):
        if model == "old-model":
            raise errors.APIError(404, {"error": {"code": 404, "message": "gone", "status": "NOT_FOUND"}})
        return f"ok:{model}"

    assert ai._call(["old-model", "new-model"], gone) == ("ok:new-model", "new-model")

    def limited(model):
        raise errors.APIError(429, {"error": {"code": 429, "message": "quota", "status": "RESOURCE_EXHAUSTED"}})

    with pytest.raises(ai.AIError, match="rate limit"):
        ai._call(["m"], limited)


def test_overloaded_model_falls_back():
    from google.genai import errors
    from app import ai

    def busy(model):
        if model == "busy":
            raise errors.APIError(503, {"error": {"code": 503, "message": "high demand", "status": "UNAVAILABLE"}})
        return "ok"

    assert ai._call(["busy", "calm"], busy) == ("ok", "calm")


def test_new_theory_visuals_validate():
    from app.schemas import Scene
    mcq = {"question": "q", "options": ["a", "b", "c", "d"], "answer_index": 0}
    for visual in ({"type": "cycle", "steps": [{"label": "a"}, {"label": "b"}, {"label": "c"}]},
                   {"type": "compare", "left": {"title": "A", "points": ["x", "y"]},
                    "right": {"title": "B", "points": ["x", "y"]}},
                   {"type": "timeline", "events": [{"when": "1", "label": "a"}, {"when": "2", "label": "b"},
                                                   {"when": "3", "label": "c"}]}):
        Scene.model_validate({"title": "t", "story": "s", "visual": visual, "mcqs": [mcq]})
    with pytest.raises(ValidationError):
        Scene.model_validate({"title": "t", "story": "s", "mcqs": [mcq],
                              "visual": {"type": "cycle", "steps": [{"label": "only one"}]}})


def test_drawing_keeps_points_on_the_sheet_and_needs_real_shapes():
    def lesson_with(shape):
        lesson = copy.deepcopy(DEMO_LESSON)
        lesson["scenes"][0]["visual"] = {"type": "drawing", "parts": [
            {"name": "Leaf", "colour": "green", "shapes": [shape]},
            {"name": "Water", "colour": "blue", "shapes": [{"kind": "dots", "points": [[10, 10]]}]}]}
        return lesson
    ok = Lesson.model_validate(lesson_with({"kind": "area", "points": [[-4, 5], [50, 108], [90, 20]]}))
    assert ok.scenes[0].visual.parts[0].shapes[0].points == [[0, 5], [50, 100], [90, 20]]
    for bad in ({"kind": "area", "points": [[1, 1], [2, 2]]}, {"kind": "star", "points": [[1, 1]]},
                {"kind": "circle", "points": [[1]]}, {"kind": "line", "points": [[1, 1], [float("nan"), 2]]}):
        with pytest.raises(ValidationError):
            Lesson.model_validate(lesson_with(bad))
