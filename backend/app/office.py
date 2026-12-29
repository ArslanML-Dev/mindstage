"""PowerPoint, OpenDocument, Excel and web files as pages of notes: the words in their order, the tables, and the pictures.

These files are zips of XML, so Python's own library reads them. A slide stays a slide: its title, its points and its
largest picture make one page. Formulas, animations and shapes that only decorate are left out.
"""
import csv
import io
import posixpath
import re
import zipfile
from dataclasses import dataclass, field
from html.parser import HTMLParser
from xml.etree import ElementTree

MAX_SLIDES, MAX_ROWS = 60, 40
PICTURE = 2_000_000  # bytes; the same limit as in sheets.py


@dataclass
class Slide:
    text: str = ""  # one line for each point, "# " before the title, " | " between the cells of a table
    pictures: list[bytes] = field(default_factory=list)
    said: str = ""  # speaker notes: for the lesson, never for the board


def _tree(z: zipfile.ZipFile, name: str):
    data = z.read(name)
    if b"<!ENTITY" in data:  # nothing honest needs one here, and they can grow without end
        raise ValueError("entities in the file")
    return ElementTree.fromstring(data)


def _tag(el) -> str:
    return el.tag.rsplit("}", 1)[-1]


def _all(el, tag: str) -> list:
    return [e for e in el.iter() if _tag(e) == tag]


def _attr(el, name: str) -> str:
    return next((v for k, v in el.attrib.items() if k.rsplit("}", 1)[-1] == name), "")


def _links(z: zipfile.ZipFile, part: str) -> dict[str, str]:
    """What the parts of one file are called inside the zip, by their ids."""
    folder, name = posixpath.split(part)
    try:
        rels = _tree(z, f"{folder}/_rels/{name}.rels")
    except KeyError:
        return {}
    return {r.get("Id", ""): posixpath.normpath(posixpath.join(folder, r.get("Target", ""))).lstrip("/")
            if not r.get("Target", "").startswith("/") else r.get("Target", "").lstrip("/")
            for r in rels if r.get("TargetMode") != "External"}


def _row(cells: list[str]) -> str:
    return " | ".join(" ".join(c.split()).replace("|", "/") or "–" for c in cells)


def _drawn_text(shape) -> list[str]:
    """The paragraphs in one box of a slide. Line breaks inside a paragraph become spaces."""
    lines = []
    for p in _all(shape, "p"):
        text = " ".join("".join((e.text or "") if _tag(e) == "t" else " " if _tag(e) == "br" else "" for e in p.iter()).split())
        if text:
            lines.append(text)
    return lines


def _chart(z: zipfile.ZipFile, part: str) -> list[str]:
    """A chart as the table of numbers behind it."""
    tree = _tree(z, part)
    series = _all(tree, "ser")[:4]
    if not series:
        return []

    def points(ser, tags: tuple[str, ...]) -> list[str]:
        box = next((e for e in ser.iter() if _tag(e) in tags), None)
        return [(v.text or "") for pt in _all(box, "pt") for v in _all(pt, "v")] if box is not None else []

    def tidy(v: str) -> str:
        try:
            return f"{float(v):.4g}"
        except ValueError:
            return v

    names = [" ".join(points(s, ("tx",))) for s in series]
    labels, values = points(series[0], ("cat", "xVal")), [points(s, ("val", "yVal")) for s in series]
    rows = [_row([label, *(tidy(v[i]) if i < len(v) else "" for v in values)]) for i, label in enumerate(labels[:12])]
    return ([_row(["", *names])] if any(names) and rows else []) + rows


def _slide(z: zipfile.ZipFile, part: str) -> Slide:
    links, tree, title, body, tables = _links(z, part), _tree(z, part), "", [], []
    spots: list[tuple[int, int, list[str]]] = []  # boxes are read from the top of the slide, as the class would
    for shape in tree.iter():
        kind = _tag(shape)
        if kind == "sp":
            lines, place = _drawn_text(shape), next((_attr(p, "type") for p in _all(shape, "ph")), None)
            if place in ("dt", "ftr", "sldNum") or not lines:
                continue
            if place in ("title", "ctrTitle") and not title:
                title = " ".join(lines)
                continue
            off = next(iter(_all(shape, "off")), None)
            at = (int(off.get("y", 0)), int(off.get("x", 0))) if off is not None else (0, 0)
            points = place in (None, "") and len(lines) > 1 or place in ("body", "obj") or (place == "" and lines)
            spots.append((*at, [f"- {t}" if points and len(lines) > 1 else t for t in lines]))
        elif kind == "tbl":
            tables += [_row([" ".join(_drawn_text(c)) for c in _all(r, "tc")]) for r in _all(shape, "tr")]
        elif kind == "chart" and links.get(_attr(shape, "id"), "").endswith(".xml"):
            tables += _chart(z, links[_attr(shape, "id")])
    body = [t for _, _, lines in sorted(spots, key=lambda s: s[:2]) for t in lines]
    if not title and body and len(body[0]) <= 90:
        title = body.pop(0).removeprefix("- ")
    pictures = []
    for blip in _all(tree, "blip"):
        name = links.get(_attr(blip, "embed"), "")
        if name in z.namelist() and 8_000 < z.getinfo(name).file_size <= PICTURE:
            pictures.append(z.read(name))
    notes = next((v for v in links.values() if "notesSlide" in v), "")
    said = " ".join(t for sp in _all(_tree(z, notes), "sp") for t in _drawn_text(sp)
                    if not any(_attr(p, "type") in ("sldNum", "hdr", "dt", "ftr") for p in _all(sp, "ph"))) if notes in z.namelist() else ""
    return Slide("\n".join(([f"# {title}"] if title else []) + body + tables), sorted(pictures, key=len, reverse=True), said)


def pptx(z: zipfile.ZipFile) -> list[Slide]:
    links, order = _links(z, "ppt/presentation.xml"), _all(_tree(z, "ppt/presentation.xml"), "sldId")
    parts = [links.get(next((v for k, v in s.attrib.items() if k.endswith("}id")), ""), "") for s in order]
    shown = []
    for part in [p for p in parts if p in z.namelist()][:MAX_SLIDES]:
        if _tree(z, part).get("show") != "0":  # a hidden slide stays hidden
            shown.append(_slide(z, part))
    return shown


def _open_text(z: zipfile.ZipFile, root) -> Slide:
    """The paragraphs, points, tables and pictures under one part of an OpenDocument file."""
    lines: list[str] = []

    def words(el) -> str:
        return " ".join("".join(el.itertext()).split())

    def walk(el, point=False):
        for e in el:
            tag = _tag(e)
            if tag == "h" or (tag == "frame" and _attr(e, "class") == "title"):
                lines.extend([f"# {words(e)}"] if words(e) else [])
            elif tag == "p":
                if words(e):
                    lines.append(f"- {words(e)}" if point else words(e))
                walk(e, point)  # a picture may sit inside a paragraph
            elif tag == "table-row":
                cells = [words(c) for c in e if _tag(c) == "table-cell"]
                if any(cells):
                    lines.append(_row(cells))
            elif tag not in ("notes", "span", "a"):
                walk(e, point or tag == "list-item")

    walk(root)
    names = [_attr(i, "href") for i in _all(root, "image")]
    pictures = [z.read(n) for n in dict.fromkeys(names) if n in z.namelist() and 8_000 < z.getinfo(n).file_size <= PICTURE]
    said = " ".join(words(n) for n in _all(root, "notes"))
    return Slide("\n".join(lines), sorted(pictures, key=len, reverse=True), said)


def odp(z: zipfile.ZipFile) -> list[Slide]:
    return [_open_text(z, page) for page in _all(_tree(z, "content.xml"), "page")[:MAX_SLIDES]]


def odt(z: zipfile.ZipFile) -> list[Slide]:
    return [_open_text(z, body) for body in _all(_tree(z, "content.xml"), "text")[:1]]


def xlsx(z: zipfile.ZipFile) -> list[Slide]:
    names = z.namelist()
    shared = ["".join(t.text or "" for t in _all(si, "t")) for si in _all(_tree(z, "xl/sharedStrings.xml"), "si")] if "xl/sharedStrings.xml" in names else []
    links, out = _links(z, "xl/workbook.xml"), []
    for sheet in _all(_tree(z, "xl/workbook.xml"), "sheet")[:12]:
        part = links.get(next((v for k, v in sheet.attrib.items() if k.endswith("}id")), ""), "")
        if part not in names or sheet.get("state", "visible") != "visible":
            continue
        rows = []
        for row in _all(_tree(z, part), "row"):
            cells: dict[int, str] = {}
            for c in [c for c in row if _tag(c) == "c"]:
                column = 0
                for ch in re.match(r"[A-Z]*", c.get("r", "")).group():
                    column = column * 26 + ord(ch) - 64
                value = next((v.text or "" for v in _all(c, "v")), "") or "".join(t.text or "" for t in _all(c, "t"))
                cells[column or len(cells) + 1] = shared[int(value)] if c.get("t") == "s" and value.isdigit() and int(value) < len(shared) else value
            if any(v.strip() for v in cells.values()):
                rows.append(_row([cells.get(i, "") for i in range(min(cells), min(max(cells), 12) + 1)]))
            if len(rows) >= MAX_ROWS:
                break
        if rows:
            out.append(Slide("\n".join([f"# {sheet.get('name', 'Sheet')}", *rows])))
    return out


def table(data: bytes, tabs: bool = False) -> list[Slide]:
    rows = [r for r in csv.reader(io.StringIO(plain(data)), delimiter="\t" if tabs else ",") if any(c.strip() for c in r)]
    return [Slide("\n".join(_row(r[:12]) for r in rows[:MAX_ROWS * 3]))]


class _Page(HTMLParser):
    """The words of a web page, without its scripts and menus."""
    def __init__(self):
        super().__init__()
        self.lines, self.now, self.start, self.skip, self.cells = [], [], "", 0, None

    def end(self):
        text = " ".join("".join(self.now).split())
        if text and self.cells is None:
            self.lines.append(self.start + text)
        self.now, self.start = ([], "") if self.cells is None else (self.now, "")

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "nav", "head", "footer", "svg"):
            self.skip += 1
        elif tag == "tr":
            self.end()
            self.cells = []
        elif tag in ("td", "th"):
            self.now = []
        elif tag in ("p", "div", "br", "li", "section", "table", "h1", "h2", "h3", "h4"):
            self.end()
            if self.cells is None:
                self.start = "# " if tag[0] == "h" else "- " if tag == "li" else ""

    def handle_endtag(self, tag):
        if tag in ("script", "style", "nav", "head", "footer", "svg"):
            self.skip = max(0, self.skip - 1)
        elif tag in ("td", "th") and self.cells is not None:
            self.cells.append("".join(self.now))
            self.now = []
        elif tag == "tr" and self.cells is not None:
            row, self.cells = self.cells, None
            if any(c.strip() for c in row):
                self.lines.append(_row(row))
            self.now = []
        elif tag in ("p", "div", "li", "section", "h1", "h2", "h3", "h4"):
            self.end()

    def handle_data(self, data):
        if not self.skip:
            self.now.append(data)


def html(data: bytes) -> list[Slide]:
    page = _Page()
    page.feed(plain(data))
    page.end()
    return [Slide("\n".join(page.lines))]


def rtf(data: bytes) -> list[Slide]:
    """Rich text without its formatting. Groups that hold fonts, styles or pictures are dropped whole."""
    text, out, stack, skip, gap = data.decode("latin-1"), [], [], False, 0
    for m in re.finditer(r"\\u(-?\d+) ?|\\'([0-9a-fA-F]{2})|\\([a-z]+)(-?\d*) ?|\\([^a-z])|([{}])|([^\\{}\r\n]+)", text):
        code, byte, word, _, sign, brace, plain_text = m.groups()
        if brace == "{":
            stack.append(skip)
        elif brace == "}":
            skip = stack.pop() if stack else False
        elif sign == "*" or word in ("fonttbl", "colortbl", "stylesheet", "pict", "info", "header", "footer", "themedata", "listtable"):
            skip = True
        elif skip:
            continue
        elif code:
            out.append(chr(int(code) % 65536))
            gap = 1  # the letter after it is for readers that don't know the first
        elif word in ("par", "line", "row"):
            out.append("\n")
        elif word in ("tab", "cell"):
            out.append(" ")
        elif sign in ("{", "}", "\\"):
            out.append(sign)
        elif byte or plain_text:
            piece = bytes.fromhex(byte).decode("cp1252", "ignore") if byte else plain_text
            out.append(piece[gap:])
            gap = 0
    return [Slide("".join(out).encode("utf-16", "surrogatepass").decode("utf-16", "ignore"))]


def plain(data: bytes) -> str:
    """Text as it was saved: UTF-8, what Windows Notepad calls Unicode, or an old Windows page."""
    if data[:2] in (b"\xff\xfe", b"\xfe\xff"):
        return data.decode("utf-16", "ignore")
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        return data.decode("cp1252", "ignore")


ZIPPED = {".pptx": pptx, ".ppsx": pptx, ".odp": odp, ".odt": odt, ".xlsx": xlsx}
FLAT = {".rtf": rtf, ".html": html, ".htm": html, ".csv": table, ".tsv": lambda data: table(data, tabs=True)}


def slides(ext: str, data: bytes) -> list[Slide]:
    """The pages of one file, in order."""
    if ext in FLAT:
        return FLAT[ext](data)
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        return [s for s in ZIPPED[ext](z) if s.text or s.pictures]
