import io
import zipfile

from app import ai, sheets
from tests.conftest import NOTES

JPEG = b"\xff\xd8\xff\xe0" + b"photo" * 2000
TYPED = """# Photosynthesis
Green plants make their own food from light, water and
carbon dioxide. It happens in the leaves.

What it needs:
- Sunlight
- Water from the roots
1. Light is caught by chlorophyll

7
"""


def make(client, classroom, **kw):
    head = {"x-teacher-token": classroom["teacher_token"]}
    r = client.post(f"/api/classrooms/{classroom['code']}/lesson", headers=head, **kw)
    assert r.status_code == 200, r.text
    return r.json(), f"/api/classrooms/{classroom['code']}", head


def test_notes_keep_their_headings_points_and_words():
    assert sheets.blocks(TYPED) == [
        {"k": "h", "t": "Photosynthesis"},
        {"k": "p", "t": "Green plants make their own food from light, water and carbon dioxide. It happens in the leaves."},
        {"k": "h", "t": "What it needs"}, {"k": "li", "t": "Sunlight"}, {"k": "li", "t": "Water from the roots"},
        {"k": "li", "t": "1. Light is caught by chlorophyll"}]
    long = "\n\n".join(f"Topic {i}\n\n" + "The leaf takes in light and makes sugar. " * 9 for i in range(12))
    pages = sheets.lay_out(long)
    assert len(pages) > 5 and all(p.lines[-1]["k"] != "h" for p in pages)
    said = " ".join(b["t"] for p in pages for b in p.lines)
    assert said.split() == long.split()  # nothing lost, nothing reworded


def test_a_page_reaches_students_only_once_it_is_on_the_board(client, classroom):
    lesson, url, head = make(client, classroom, data={"notes": NOTES})
    assert lesson["note_pages"] == client.get(f"{url}/lesson").json()["note_pages"] == 1
    assert client.get(f"{url}/note-pages/1").status_code == 404
    page = client.get(f"{url}/note-pages/1", headers=head).json()
    assert " ".join(b["t"] for b in page["lines"]) == NOTES
    code, token = classroom["code"], classroom["teacher_token"]
    with client.websocket_connect(f"/ws/{code}?role=teacher&token={token}") as board:
        board.send_json({"type": "page", "page": "n9"})  # there is no such page
        board.send_json({"type": "page", "page": "n1"})
        while (got := board.receive_json())["type"] != "page":
            pass
        assert got["page"] == "n1"
    assert client.get(f"{url}/note-pages/1").json() == page
    mark = {"id": "mark1", "t": "pen", "c": "rani", "w": 2, "p": [10, 10, 200, 300]}
    ink = {"lesson_id": lesson["lesson_id"], "page": "n1", "add": [mark]}
    assert client.post(f"{url}/ink", json=ink, headers=head).status_code == 200
    assert client.get(f"{url}/ink").json()["pages"]["n1"] == [mark]


def test_the_topic_and_the_notes_are_both_taught(client, classroom, monkeypatch):
    seen, write = [], ai.generate_lesson
    monkeypatch.setattr(ai, "generate_lesson", lambda text, *a, **k: seen.append(text) or write(text, *a, **k))
    _, url, head = make(client, classroom, data={"notes": NOTES, "topic": "Leaves"})
    assert seen[0].startswith("Today's lesson: Leaves") and seen[0].endswith(NOTES)
    assert "Today's lesson" not in str(client.get(f"{url}/note-pages/1", headers=head).json())  # their page stays theirs


def test_a_photo_is_kept_with_what_it_says(client, classroom, monkeypatch):
    monkeypatch.setattr(ai, "transcribe", lambda data, mime: NOTES)
    lesson, url, head = make(client, classroom, files={"file": ("page.jpg", JPEG)})
    assert lesson["note_pages"] == 2
    assert client.get(f"{url}/note-pages/1", headers=head).json()["picture"].startswith("data:image/jpeg;base64,")
    assert client.get(f"{url}/note-pages/2", headers=head).json()["lines"]


def test_a_pdf_page_with_a_chart_is_kept_as_the_browser_drew_it(client, classroom):
    says = ["Friction is a force that slows things down.", "Rough surfaces give more friction than smooth ones."]
    words = [b"BT /F 12 Tf 72 700 Td (%s) Tj ET" % w.encode() for w in says]
    parts = [b"<</Type/Catalog/Pages 2 0 R>>", b"<</Type/Pages/Kids[3 0 R 4 0 R]/Count 2>>",
             *(b"<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents %d 0 R/Resources<</Font<</F 7 0 R>>>>>>" % n for n in (5, 6)),
             *(b"<</Length %d>>stream\n%s\nendstream" % (len(w), w) for w in words), b"<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"]
    pdf = b"%PDF-1.4\n" + b"".join(b"%d 0 obj\n%s\nendobj\n" % (i, p) for i, p in enumerate(parts, 1)) + b"trailer<</Root 1 0 R/Size 8>>\nstartxref\n0\n%%EOF"
    files = [("file", ("notes.pdf", pdf)), ("shots", ("1.jpg", JPEG)), ("shots", ("1.jpg", JPEG + b"half")),
             ("shots", ("2.jpg", b"<svg>not a photo</svg>")), ("shots", ("9.jpg", JPEG + b"no such page"))]
    lesson, url, head = make(client, classroom, files=files)
    pages = [client.get(f"{url}/note-pages/{n + 1}", headers=head).json() for n in range(lesson["note_pages"])]
    assert [bool(p["picture"]) for p in pages] == [False, True, True, False]


def test_a_topic_has_no_pages_and_repeated_pictures_show_once(client, classroom):
    assert make(client, classroom, data={"topic": "Photosynthesis"})[0]["note_pages"] == 0
    word = io.BytesIO()
    with zipfile.ZipFile(word, "w") as z:
        z.writestr("word/media/image1.jpeg", JPEG)
        z.writestr("word/media/image2.jpeg", JPEG)
        z.writestr("word/media/image3.emf", b"x" * 9000)  # a kind no browser shows
    pages = sheets.pages_of("", "notes.docx", word.getvalue(), NOTES)
    assert [p.mime for p in pages] == ["", "image/jpeg"]
    assert sheets.pages_of("", "notes.pdf", b"%PDF- broken", NOTES)[0].lines  # the words still make pages
