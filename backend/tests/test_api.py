from app import ratelimit
from tests.conftest import NOTES


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok", "ai": "demo"}


def test_lesson_requires_teacher_token(client, classroom):
    r = client.post(f"/api/classrooms/{classroom['code']}/lesson", data={"notes": NOTES})
    assert r.status_code == 403


def test_full_lesson_and_rag_flow(client, classroom):
    code, token = classroom["code"], classroom["teacher_token"]
    r = client.post(f"/api/classrooms/{code}/lesson", data={"notes": NOTES}, headers={"x-teacher-token": token})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["chunks_indexed"] >= 1 and len(body["lesson"]["scenes"]) >= 2

    assert client.get(f"/api/classrooms/{code}").json()["has_lesson"] is True
    assert client.get(f"/api/classrooms/{code.lower()}/lesson").status_code == 200

    r = client.post(f"/api/classrooms/{code}/ask", json={"student": "Riya", "question": "Where do plants get carbon dioxide?"})
    assert r.status_code == 200
    out = r.json()
    assert out["sources"] and "stomata" in out["sources"][0]["text"]

    report = client.get(f"/api/classrooms/{code}/report", headers={"x-teacher-token": token}).json()
    assert report["doubts"][0]["student"] == "Riya"


def test_text_file_upload(client, classroom):
    r = client.post(f"/api/classrooms/{classroom['code']}/lesson",
                    files={"file": ("notes.txt", NOTES.encode(), "text/plain")},
                    headers={"x-teacher-token": classroom["teacher_token"]})
    assert r.status_code == 200, r.text


def test_photo_upload_needs_ai_key(client, classroom):
    r = client.post(f"/api/classrooms/{classroom['code']}/lesson",
                    files={"file": ("notes.jpg", b"\xff\xd8\xfffake", "image/jpeg")},
                    headers={"x-teacher-token": classroom["teacher_token"]})
    assert r.status_code == 422 and "GEMINI_API_KEY" in r.json()["detail"]


def test_unknown_class_404(client):
    assert client.get("/api/classrooms/ZZZZZZ").status_code == 404


def test_ask_is_rate_limited_per_class(client, classroom):
    code = classroom["code"]
    limit = ratelimit.LIMITS["ask"][0]
    for _ in range(limit):
        assert client.post(f"/api/classrooms/{code}/ask", json={"student": "A", "question": "What is it?"}).status_code == 200
    r = client.post(f"/api/classrooms/{code}/ask", json={"student": "A", "question": "What is it?"})
    assert r.status_code == 429


def test_classroom_creation_is_rate_limited_per_ip(client):
    limit = ratelimit.LIMITS["create_classroom_ip"][0]
    for _ in range(limit):
        assert client.post("/api/classrooms", json={"title": "x"}).status_code == 201
    assert client.post("/api/classrooms", json={"title": "x"}).status_code == 429
    # A different client still gets through: one bot can't lock everyone out.
    assert client.post("/api/classrooms", json={"title": "x"},
                       headers={"x-forwarded-for": "203.0.113.9"}).status_code == 201


def test_classroom_creation_has_a_global_cap(client):
    limit = ratelimit.LIMITS["create_classroom"][0]
    for i in range(limit):
        ip = {"x-forwarded-for": f"10.0.{i // 250}.{i % 250}"}
        assert client.post("/api/classrooms", json={"title": "x"}, headers=ip).status_code == 201
    assert client.post("/api/classrooms", json={"title": "x"},
                       headers={"x-forwarded-for": "192.0.2.1"}).status_code == 429


def test_oversized_upload_is_rejected(client, classroom):
    big = b"a" * (10 * 1024 * 1024 + 10)
    r = client.post(f"/api/classrooms/{classroom['code']}/lesson",
                    files={"file": ("notes.txt", big, "text/plain")},
                    headers={"x-teacher-token": classroom["teacher_token"]})
    assert r.status_code == 422 and "too big" in r.json()["detail"]


def test_lesson_from_a_bare_topic(client, classroom):
    r = client.post(f"/api/classrooms/{classroom['code']}/lesson", data={"topic": "Photosynthesis"},
                    headers={"x-teacher-token": classroom["teacher_token"]})
    assert r.status_code == 200 and r.json()["chunks_indexed"] >= 1  # the lesson itself becomes the class notes
    r = client.post(f"/api/classrooms/{classroom['code']}/lesson", data={"topic": "x"},
                    headers={"x-teacher-token": classroom["teacher_token"]})
    assert r.status_code == 422
