"""A lesson opens while it is being written: which model is used, what is repaired, and what the class sees."""
import copy
import json
import time
from types import SimpleNamespace

import pytest

from app import ai
from app.ai import DEMO_LESSON, lesson_so_far, parse_lesson
from tests.conftest import NOTES

FLASH, LITE = ai.LESSON_MODELS
WHOLE = json.dumps({"topic": DEMO_LESSON["topic"], "summary_notes": DEMO_LESSON["summary_notes"], "scenes": DEMO_LESSON["scenes"]})
SCENES = len(DEMO_LESSON["scenes"])


@pytest.fixture
def models(monkeypatch):
    """Give each model a script: text to write, seconds to wait, or an error to raise. Returns (scripts, prompts)."""
    scripts, prompts = {}, []

    def stream(model, contents, config):
        prompts.append((model, contents))
        for step in scripts[model].pop(0):
            if isinstance(step, Exception):
                raise step
            if isinstance(step, (int, float)):
                time.sleep(step)
            else:
                yield SimpleNamespace(text=step)

    monkeypatch.setattr(ai, "get_settings", lambda: SimpleNamespace(ai_enabled=True, gemini_model="other", gemini_api_key="k", gemini_embed_model="e"))
    monkeypatch.setattr(ai, "_client", lambda *a: SimpleNamespace(models=SimpleNamespace(generate_content_stream=stream)))
    monkeypatch.setattr(ai, "SILENT_SECONDS", 0.2)
    monkeypatch.setattr(ai, "SLOW_SECONDS", 0.1)
    monkeypatch.setattr(ai, "STUCK_SECONDS", 0.4)
    monkeypatch.setattr(ai, "_stalled", {})
    return scripts, prompts


def pieces(text, n=12):
    size = len(text) // n + 1
    return [text[i:i + size] for i in range(0, len(text), size)]


def busy(code=503):
    from google.genai import errors
    return errors.APIError(code, {"error": {"code": code, "message": "no", "status": "X"}})


def test_first_scenes_are_ready_before_the_rest(models):
    models[0][FLASH] = [pieces(WHOLE)]
    drafts = []
    lesson, engine = ai.generate_lesson("notes", on_draft=lambda d, m: drafts.append(d))
    assert engine == FLASH and len(drafts) == 1 and len(drafts[0].scenes) == 2 and len(lesson.scenes) == SCENES
    assert lesson.scenes[:2] == drafts[0].scenes


def test_a_silent_model_costs_seconds_not_a_whole_time_limit(models):
    models[0].update({FLASH: [[3, WHOLE]], LITE: [pieces(WHOLE), pieces(WHOLE)]})
    start = time.monotonic()
    assert ai.generate_lesson("notes")[1] == LITE
    assert time.monotonic() - start < 1.5
    # The next lesson doesn't wait for the stalled model at all.
    assert ai.generate_lesson("notes")[1] == LITE and [m for m, _ in models[1]] == [FLASH, LITE, LITE]


def test_a_slow_start_is_raced_but_not_held_against_a_model(models, monkeypatch):
    monkeypatch.setattr(ai, "SLOW_SECONDS", 5)
    models[0].update({FLASH: [[1, WHOLE], pieces(WHOLE)], LITE: [pieces(WHOLE)]})
    assert ai.generate_lesson("notes")[1] == LITE and ai.generate_lesson("notes")[1] == FLASH


def test_an_overloaded_or_rate_limited_model_is_skipped(models):
    for code in (503, 429):
        models[0].update({FLASH: [[busy(code)]], LITE: [pieces(WHOLE)]})
        assert ai.generate_lesson("notes")[1] == LITE


def test_a_short_spike_everywhere_gets_one_more_round(models, monkeypatch):
    monkeypatch.setattr(ai, "BREATHER", 0)
    models[0].update({FLASH: [[busy()], pieces(WHOLE)], LITE: [[busy()], [busy()]], "other": [[busy()]]})
    assert ai.generate_lesson("notes")[1] == FLASH
    models[0].update({FLASH: [[busy()], [busy()]], LITE: [[busy()]] * 4, "other": [[busy()], [busy()]]})
    with pytest.raises(ai.AIError, match="overloaded"):  # and then it stops
        ai.generate_lesson("notes")


def test_a_bad_key_is_said_at_once(models):
    models[0][FLASH] = [[busy(403)]]
    with pytest.raises(ai.AIError, match="GEMINI_API_KEY"):
        ai.generate_lesson("notes")


def test_a_rejected_answer_is_asked_again_with_the_reason(models):
    models[0].update({FLASH: [['{"topic": "x", "scenes": []}']], LITE: [pieces(WHOLE)]})
    assert ai.generate_lesson("notes")[1] == LITE
    assert "rejected" not in models[1][0][1] and "rejected" in models[1][1][1]


def test_a_model_that_stops_halfway_is_finished_by_another(models, monkeypatch):
    cut = WHOLE.index(json.dumps(DEMO_LESSON["scenes"][2])[:40]) + 60
    models[0][FLASH] = [[*pieces(WHOLE[:cut]), 2]]
    monkeypatch.setattr(ai, "_json_call", lambda *a, **k: ({"scenes": copy.deepcopy(DEMO_LESSON["scenes"][2:])}, LITE))
    assert len(ai.generate_lesson("notes")[0].scenes) == SCENES
    # And when that fails too, the class keeps what it has.
    def fail(*a, **k):
        raise ai.AIError("busy")
    models[0][FLASH] = [[*pieces(WHOLE[:cut]), busy()]]
    monkeypatch.setattr(ai, "_json_call", fail)
    assert len(ai.generate_lesson("notes")[0].scenes) == 2


def test_long_words_are_cut_and_one_bad_scene_is_left_out():
    raw = copy.deepcopy(DEMO_LESSON)
    raw["scenes"][0]["visual"] = {"type": "cycle", "steps": [{"label": "a", "detail": "word " * 20}, {"label": "b"}, {"label": "c"}]}
    detail = parse_lesson(json.dumps(raw)).scenes[0].visual.steps[0].detail
    assert len(detail) <= 70 and detail.endswith("word")
    raw["scenes"][3]["mcqs"] = []
    assert len(parse_lesson(json.dumps(raw)).scenes) == SCENES - 1
    for scene in raw["scenes"][1:]:
        scene["mcqs"] = []
    with pytest.raises(ValueError):
        parse_lesson(json.dumps(raw))


def test_nothing_is_shown_from_a_half_written_scene():
    second = WHOLE.index(json.dumps(DEMO_LESSON["scenes"][1])[:40])
    assert lesson_so_far(WHOLE[:second + 30]) is None and lesson_so_far("```json\n" + WHOLE) is not None


def test_class_opens_early_and_grows(client, classroom, monkeypatch):
    whole, go = parse_lesson(WHOLE), []

    def slow(text, from_topic=False, *a, on_draft=None):
        on_draft(whole.model_copy(update={"scenes": whole.scenes[:2]}), "test")
        while not go:
            time.sleep(0.02)
        return whole, "test"
    monkeypatch.setattr(ai, "generate_lesson", slow)
    url, head = f"/api/classrooms/{classroom['code']}/lesson", {"x-teacher-token": classroom["teacher_token"]}
    with client:  # one event loop for the request, the socket and the messages sent after the request is answered
        with client.websocket_connect(f"/ws/{classroom['code']}?role=student&name=Aman") as student:
            student.receive_json()
            first = client.post(url, data={"notes": NOTES, "early": "true"}, headers=head).json()
            assert first["writing"] and len(first["lesson"]["scenes"]) == 2
            seen = client.get(url)
            assert seen.json()["writing"] and [student.receive_json()["type"] for _ in range(2)] == ["lesson", "scene"]
            student.send_json({"type": "answer", "scene": 0, "question": 0, "choice": 0, "lesson_id": first["lesson_id"]})
            assert student.receive_json()["type"] == "answer_result"
            go.append(1)
            assert student.receive_json() == {"type": "lesson_ready"}
        done = client.get(url, headers={"if-none-match": seen.headers["etag"]})
        assert done.status_code == 200 and not done.json()["writing"] and len(done.json()["lesson"]["scenes"]) == SCENES
        assert done.json()["lesson_id"] == first["lesson_id"]
        report = client.get(f"/api/classrooms/{classroom['code']}/report", headers=head).json()
        assert report["students"][0]["answered"] == 1  # an answer given early still counts


def test_early_errors_reach_the_teacher(client, classroom, monkeypatch):
    def broken(*a, **k):
        raise ai.AIError("The AI is overloaded right now.")
    monkeypatch.setattr(ai, "generate_lesson", broken)
    r = client.post(f"/api/classrooms/{classroom['code']}/lesson", data={"topic": "Gravity", "early": "true"},
                    headers={"x-teacher-token": classroom["teacher_token"]})
    assert r.status_code == 422 and "overloaded" in r.json()["detail"]


def test_waiting_for_the_ai_holds_no_database_connection(client, classroom, monkeypatch):
    from app.db import engine
    held = []
    client.post(f"/api/classrooms/{classroom['code']}/lesson", data={"notes": NOTES}, headers={"x-teacher-token": classroom["teacher_token"]})
    real = ai.answer
    monkeypatch.setattr(ai, "answer", lambda *a: held.append(engine.pool.checkedout()) or real(*a))
    assert client.post(f"/api/classrooms/{classroom['code']}/ask", json={"student": "A", "question": "What is chlorophyll?"}).status_code == 200
    assert held == [0]
