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


def test_a_photo_is_kept_with_what_it_says(client, classroom, monkeypatch):
    monkeypatch.setattr(ai, "transcribe", lambda data, mime: NOTES)
    lesson, url, head = make(client, classroom, files={"file": ("page.jpg", JPEG)})
    assert lesson["note_pages"] == 2
    assert client.get(f"{url}/note-pages/1", headers=head).json()["picture"].startswith("data:image/jpeg;base64,")
    assert client.get(f"{url}/note-pages/2", headers=head).json()["lines"]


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
