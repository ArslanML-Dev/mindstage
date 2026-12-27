from tests.test_study import gemini  # noqa: F401  (a fixture)

LETTERS = list("কখগঘচছজঝটঠ")
READ = {"letters": LETTERS, "words": [a + "ল" for a in LETTERS], "paragraph": ["এটা আমার বাড়ি।"] * 4, "story": ["রিনা রোজ মাঠে যায়।"] * 7}
JOB = {"who": "A tailor", "uses": "Measures cloth."}
WORK = {"jobs": [JOB] * 3, "task": "Measure a room", "story": "It needs a mat.", "need": ["A string"], "steps": ["Measure."] * 3, "good": ["It fits."] * 3}


def step(teacher, count, minutes=10):
    return {"minutes": minutes, "teacher": teacher, "does": ["Do this"] * count}


def plan(*teachers, count=2):
    return {"goals": ["Name three"] * count, "ready": [], "steps": [step(t, count if t else 1) for t in teachers]}


def test_reading_is_checked_and_shared(client, gemini):  # noqa: F811
    answers, asked = gemini
    answers += [{**READ, "letters": ["A", *LETTERS[1:]]}, {**READ, "letters": [LETTERS[0]] * 10}, READ]
    first = client.post("/api/study/reading", json={"lang": "bn"}).json()
    assert first == client.post("/api/study/reading", json={"lang": "bn"}).json() == READ
    assert len(asked) == 3 and "Bengali" in asked[0]


def test_reading_without_a_key_says_what_still_works(client):
    r = client.post("/api/study/reading", json={"lang": "bn"})
    assert r.status_code == 422 and "English and Hindi" in r.json()["detail"]
    assert client.post("/api/study/reading", json={"lang": "en"}).status_code == 422


def test_room_gives_every_class_its_work_and_the_teacher(client, gemini):  # noqa: F811
    answers, asked = gemini
    answers += [plan(0, 3, 3, 0), plan(0, 3, 5, 0, count=3), plan(0, 3, 5, 0)]
    body = {"topic": "Water", "classes": [5, 3], "minutes": 60}
    r = client.post("/api/study/room", json=body).json()
    assert r["classes"] == [3, 5] and [s["teacher"] for s in r["steps"]] == [0, 3, 5, 0] and sum(s["minutes"] for s in r["steps"]) == 60
    assert client.post("/api/study/room", json={**body, "topic": " water ", "classes": [3, 5]}).json() == r
    assert len(asked) == 3


def test_room_works_without_a_key(client):
    r = client.post("/api/study/room", json={"topic": "Water", "classes": [1, 2, 3, 4], "minutes": 40}).json()
    assert r["engine"] == "demo" and sum(s["minutes"] for s in r["steps"]) == 40 and len(r["goals"]) == 4


def test_room_needs_two_different_classes(client):
    for classes in ([3], [3, 3], [0, 2], [1, 2, 3, 4, 5]):
        assert client.post("/api/study/room", json={"topic": "Water", "classes": classes}).status_code == 422


def test_work_is_one_call_for_a_class(client, gemini):  # noqa: F811
    answers, asked = gemini
    answers += [{**WORK, "jobs": [JOB]}, WORK]
    first = client.post("/api/study/work", json={"topic": "Area", "level": "3-5"}).json()
    assert first == client.post("/api/study/work", json={"topic": " area", "level": "3-5"}).json()
    assert len(first["jobs"]) == 3 and len(asked) == 2 and "age 8 to 11" in asked[0]


def test_work_works_without_a_key(client):
    assert client.post("/api/study/work", json={"topic": "Area"}).json()["engine"] == "demo"
