"""PowerPoint, Excel and other files: read in order, shown as pages, refused with words that help."""
import io
import zipfile

import pytest

from app import notes, sheets

A = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
REL = "http://schemas.openxmlformats.org/package/2006/relationships"
PHOTO = b"\xff\xd8\xff\xe0" + b"picture " * 1200


def packed(**files) -> bytes:
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for name, data in files.items():
            z.writestr(name.replace("__", "/"), data)
    return out.getvalue()


def rels(**to) -> str:
    return f'<Relationships xmlns="{REL}">' + "".join(f'<Relationship Id="{k}" Target="{v}"/>' for k, v in to.items()) + "</Relationships>"


def box(kind: str, *lines: str) -> str:
    return (f'<p:sp><p:nvSpPr><p:nvPr><p:ph type="{kind}"/></p:nvPr></p:nvSpPr><p:txBody>'
            + "".join(f"<a:p><a:r><a:t>{t}</a:t></a:r></a:p>" for t in lines) + "</p:txBody></p:sp>")


def deck() -> bytes:
    cells = "".join("<a:tr>" + "".join(f"<a:tc><a:txBody><a:p><a:r><a:t>{c}</a:t></a:r></a:p></a:txBody></a:tc>" for c in row) + "</a:tr>"
                    for row in (("Measure", "Rest"), ("Heart rate", "70")))
    first = box("title", "What sets the output") + box("body", "Heart rate", "Stroke volume") + box("sldNum", "1") + '<p:pic><p:blipFill><a:blip r:embed="rId7"/></p:blipFill></p:pic>'
    files = {
        "ppt/presentation.xml": f'<p:presentation {A}><p:sldIdLst><p:sldId id="1" r:id="b"/><p:sldId id="2" r:id="a"/><p:sldId id="3" r:id="c"/></p:sldIdLst></p:presentation>',
        "ppt/_rels/presentation.xml.rels": rels(a="slides/slide1.xml", b="slides/slide2.xml", c="slides/slide3.xml"),
        "ppt/slides/slide2.xml": f"<p:sld {A}>{first}</p:sld>",
        "ppt/slides/_rels/slide2.xml.rels": rels(rId7="../media/image1.png", n="../notesSlides/notesSlide1.xml"),
        "ppt/notesSlides/notesSlide1.xml": f"<p:notes {A}>{box('body', 'Ask them to feel their pulse.')}</p:notes>",
        "ppt/media/image1.png": PHOTO,
        "ppt/slides/slide1.xml": f"<p:sld {A}>{box('title', 'At rest')}<a:tbl>{cells}</a:tbl></p:sld>",
        "ppt/slides/slide3.xml": f'<p:sld {A} show="0">{box("title", "Hidden")}</p:sld>',
    }
    return packed(**files)


def test_a_deck_becomes_a_page_for_each_slide():
    text = notes.extract_text("Cardiac.PPTX", deck())
    assert text.index("What sets the output") < text.index("At rest")  # the order it is shown in, not the order of the files
    assert "feel their pulse" in text and "Hidden" not in text
    pages = sheets.pages_of("", "Cardiac.PPTX", deck(), text)
    assert [p.lines for p in pages] == [
        [{"k": "h", "t": "What sets the output"}, {"k": "li", "t": "Heart rate"}, {"k": "li", "t": "Stroke volume"}],
        [{"k": "h", "t": "At rest"}, {"k": "tr", "t": "Measure | Rest"}, {"k": "tr", "t": "Heart rate | 70"}]]
    assert pages[0].picture == PHOTO and pages[0].mime == "image/jpeg"  # beside its own words, whatever the file calls it


def test_a_deck_can_be_uploaded(client, classroom):
    url, head = f"/api/classrooms/{classroom['code']}", {"x-teacher-token": classroom["teacher_token"]}
    made = client.post(f"{url}/lesson", files={"file": ("Cardiac.pptx", deck())}, headers=head)
    assert made.status_code == 200 and made.json()["note_pages"] == 2
    page = client.get(f"{url}/note-pages/1", headers=head).json()
    assert page["lines"][0]["t"] == "What sets the output" and page["picture"].startswith("data:image/jpeg;base64,")


def test_other_files_are_read():
    sheet = packed(**{
        "xl/workbook.xml": f'<workbook {A}><sheets><sheet name="Marks" r:id="a"/></sheets></workbook>', "xl/_rels/workbook.xml.rels": rels(a="worksheets/sheet1.xml"),
        "xl/sharedStrings.xml": "<sst><si><t>Name</t></si><si><t>Asha</t></si></sst>",
        "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Unit 1</t></is></c></row>'
                                    '<row><c r="A2" t="s"><v>1</v></c><c r="C2"><v>18</v></c></row></sheetData></worksheet>'})
    assert notes.extract_text("m.xlsx", sheet) == "# Marks\nName | – | Unit 1\nAsha | – | 18"
    page = b"<head><title>x</title></head><h1>Heat</h1><script>bad()</script><ul><li>Moves</li></ul><table><tr><td>a</td><td>b</td></tr></table>"
    assert notes.extract_text("a.html", page) == "# Heat\n- Moves\na | b"
    assert notes.extract_text("a.csv", b'Name,Marks\n"Rao, A",18\n') == "Name | Marks\nRao, A | 18"
    assert notes.extract_text("a.rtf", rb"{\rtf1{\fonttbl{\f0 Arial;}}\b Heat\b0\par It moves \u2309?.\par}").split("\n") == ["Heat", "It moves \u0905."]
    ns = 'xmlns:text="t" xmlns:office="o" xmlns:draw="d"'
    odt = packed(**{"content.xml": f"<office:doc {ns}><office:text><text:h>Heat</text:h><text:list><text:list-item><text:p>It moves</text:p></text:list-item></text:list></office:text></office:doc>"})
    assert notes.extract_text("a.odt", odt) == "# Heat\n- It moves"
    assert notes.extract_text("a.txt", "ऊष्मा".encode("utf-16")) == "ऊष्मा"


@pytest.mark.parametrize("name, data, says", [
    ("old.ppt", b"\xd0\xcf\x11\xe0", "save it as a PDF"),
    ("broken.pptx", b"PK\x03\x04 nothing else", "Save it as a PDF"),
    ("fake.pptx", b"hello", "isn't really"),
    ("empty.pptx", packed(**{"ppt/presentation.xml": f"<p:presentation {A}/>"}), "no words"),
    ("bomb.pptx", packed(**{"ppt/presentation.xml": '<!DOCTYPE a [<!ENTITY b "c">]><a>&b;</a>'}), "Could not open"),
])
def test_a_file_that_cannot_be_read_says_what_to_do(name, data, says):
    with pytest.raises(notes.NotesError, match=says):
        notes.extract_text(name, data)
