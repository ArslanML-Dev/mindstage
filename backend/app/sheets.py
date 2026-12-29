"""The teacher's own notes as whiteboard pages: their words set large enough for the back row, and their pictures.

A page is lines (heading, point, sentence or row of a table, shown one at a time), one picture, or a slide with both. Nothing here calls the AI and
nothing is reworded. The browser draws the PDF pages that hold a chart, a table or a photo and sends them as `shots`;
without them, only the photos stored in the PDF as JPEG can be shown.
"""
import hashlib
import io
import logging
import re
import textwrap
import zipfile
from collections import Counter
from dataclasses import dataclass, field

from . import office

log = logging.getLogger("uvicorn.error")

MAX_PAGES, MAX_PICTURES = 40, 12
MAX_PICTURE, MAX_PICTURES_SIZE = 2_000_000, 6_000_000  # bytes, for one picture and for all of them
WIDE, ROOM = 34, 12.0  # characters in a line and lines on a sheet, at the size a classroom can read; a third is left for a picture or the pen
BULLET = re.compile(r"^\s*(?:[-*•▪◦●‣·]|\(?(?:\d{1,2}|[a-z])[.)])\s+")
SENTENCE = re.compile(r"(?<=[.?!।])\s+(?=[^a-z\s])")


@dataclass
class Page:
    lines: list[dict] = field(default_factory=list)  # {"k": "h" | "li" | "p" | "tr", "t": text}
    picture: bytes | None = None
    mime: str = ""


def _is_heading(line: str) -> bool:
    words = line.split()
    return (len(line) <= 60 and len(words) <= 8 and line[-1] not in ".,;?!।|" and line[0].isalnum() and not line[0].islower()
            and (line.endswith(":") or line.isupper() or not any(w.islower() and len(w) > 4 for w in words[1:])))


def blocks(text: str) -> list[dict]:
    """Plain text as headings, points and sentences. Lines that a PDF broke in the middle are joined again."""
    raw = [ln.strip() for ln in text.replace("\x00", "").splitlines()]
    full = max((len(ln) for ln in raw), default=0)
    out: list[dict] = []
    last = ""  # the line before, "" after a gap
    for line in raw:
        if " | " in line:  # a row of a table
            out.append({"k": "tr", "t": line})
            last = ""
            continue
        if not line or re.fullmatch(r"[\W_\d]{1,6}", line):  # a gap, a rule or a page number
            last = ""
            continue
        point = BULLET.match(line)
        runs_on = (last and out and out[-1]["k"] != "h" and last[-1] not in ".?!:।"
                   and (line[0].islower() or len(last) > 0.75 * full > 30))
        if line.startswith("#"):
            out.append({"k": "h", "t": line.lstrip("# ").rstrip(":")})
        elif point:
            out.append({"k": "li", "t": line if line[0].isdigit() else line[point.end():]})
        elif runs_on:
            out[-1]["t"] += " " + line
        elif _is_heading(line):
            out.append({"k": "h", "t": line.rstrip(":")})
        else:
            out.append({"k": "p", "t": line})
        last = line
    return [b for b in out if b["t"]]


def _cut(block: dict) -> list[dict]:
    """A long paragraph becomes one line per sentence or two, so the class reads one thought at a time."""
    if len(block["t"]) <= 170 or block["k"] == "tr":
        return [block]
    parts: list[str] = []
    for sentence in SENTENCE.split(block["t"]):
        for piece in textwrap.wrap(sentence, 260) or [sentence]:
            if parts and len(parts[-1]) + len(piece) < 130:
                parts[-1] += " " + piece
            else:
                parts.append(piece)
    return [{"k": block["k"] if i == 0 else "p", "t": t} for i, t in enumerate(parts)]


def lay_out(text: str) -> list[Page]:
    """Text over as many pages as it needs. A heading starts a new page once the current one is half full."""
    pages, used = [Page()], 0.0
    for block in (piece for b in blocks(text) for piece in _cut(b)):
        head = block["k"] == "h"
        size = 1.35 * max(1, -(-len(block["t"]) // 60)) if block["k"] == "tr" else 2.0 if head else -(-len(block["t"]) // WIDE) + 0.5
        if pages[-1].lines and (used + size > ROOM or (head and used > ROOM / 2)):
            pages.append(Page())
            used = 0.0
            if pages[-2].lines[-1]["k"] == "h" and len(pages[-2].lines) > 1:  # never leave a heading alone at the foot
                pages[-1].lines.append(pages[-2].lines.pop())
                used = 2.0
        pages[-1].lines.append(block)
        used += size
    return [p for p in pages if p.lines]


def _pdf_text(sheets) -> list[str]:
    """The words on each PDF page, with "# " in front of lines set clearly larger than the rest, or short and bold."""
    runs: list[tuple[str, float, bool]] = []

    def see(text, cm, tm, font, size):
        if text.strip():
            scale = (abs(tm[0]) + abs(tm[1])) * (abs(cm[0]) + abs(cm[1]))
            runs.append((" ".join(text.split()), round(size * scale, 1), "Bold" in str((font or {}).get("/BaseFont", ""))))

    words = [p.extract_text(visitor_text=see) or "" for p in sheets]
    sizes: Counter = Counter()
    for text, size, _ in runs:
        sizes[size] += len(text)
    body = sizes.most_common(1)[0][0] if sizes else 0
    heads = {t for t, size, bold in runs if 2 < len(t) <= 90 and (size > body * 1.15 or (bold and len(t) <= 50 and t[-1] not in ".,;"))}

    def mark(line: str) -> str:
        flat = " ".join(line.split())
        return f"# {flat}" if flat in heads and not BULLET.match(flat + " ") else line

    return ["\n".join(map(mark, w.splitlines())) for w in words]


def _pdf_pictures(page) -> list[bytes]:
    """The JPEG photos on one PDF page, exactly as they were stored."""
    found = []
    if page.get("/Rotate", 0):  # it would come out sideways
        return found
    things = ((page.get("/Resources") or {}).get("/XObject") or {}).values()
    for thing in things:
        x = thing.get_object()
        how, colour = x.get("/Filter"), x.get("/ColorSpace")
        if x.get("/Subtype") != "/Image" or (how != "/DCTDecode" and how != ["/DCTDecode"]) or colour == "/DeviceCMYK":
            continue
        if int(x.get("/Width", 0)) >= 300 and int(x.get("/Height", 0)) >= 200:
            found.append(x._data)
    return found


def _mime(data: bytes) -> str:
    return "image/jpeg" if data.startswith(b"\xff\xd8\xff") else "image/png" if data.startswith(b"\x89PNG\r\n\x1a\n") else \
        "image/webp" if data[:4] == b"RIFF" and data[8:12] == b"WEBP" else ""


def _from_file(name: str, data: bytes, text: str, shots: list[tuple[str, bytes]]) -> list[Page]:
    ext = name[name.rfind("."):].lower() if "." in name else ""
    if ext == ".pdf":
        from pypdf import PdfReader
        sheets = PdfReader(io.BytesIO(data)).pages[:40]
        words = _pdf_text(sheets)
        typed = len("".join(words).strip()) >= 50
        out: list[Page] = []
        for n, (sheet, own) in enumerate(zip(sheets, words), 1):
            seen = [data for shot, data in shots if shot == f"{n}.jpg"] or _pdf_pictures(sheet)
            out += (lay_out(own) if typed else []) + [Page(picture=p) for p in seen]
        return out if typed else out + lay_out(text)  # a scan: the pages themselves, then what they say
    if ext in office.ZIPPED or ext in office.FLAT:
        out = []
        for slide in office.slides(ext, data):
            own = lay_out(slide.text)
            pictures = [p for p in slide.pictures if _mime(p)]
            if own and pictures and len(own[0].lines) > 0:  # the slide's own picture stands beside its words
                own[0].picture = pictures.pop(0)
            out += own + [Page(picture=p) for p in pictures]
        return out
    if ext == ".docx":
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            names = [i.filename for i in z.infolist() if i.filename.startswith("word/media/") and 8_000 < i.file_size <= MAX_PICTURE]
            return lay_out(text) + [Page(picture=z.read(n)) for n in sorted(names, key=lambda n: (len(n), n))]
    return ([Page(picture=data)] if _mime(data) else []) + lay_out(text)


def pages_of(notes: str, name: str = "", data: bytes = b"", text: str = "",
             shots: list[tuple[str, bytes]] = ()) -> list[Page]:
    """Every page to keep with a lesson: pasted notes first, then the file. `text` is what was read out of the file."""
    out = lay_out(notes)
    if data:
        try:
            out += _from_file(name, data, text, shots)
        except Exception as e:  # the lesson matters more than its pages
            log.warning("note pages: %s", " ".join(str(e).split())[:200])
            out += lay_out(text)
    kept: list[Page] = []
    seen: set[str] = set()
    size = 0
    for page in out:
        if page.picture is not None:
            page.mime, mark = _mime(page.picture), hashlib.sha256(page.picture).hexdigest()
            size += len(page.picture)
            if (not page.mime or mark in seen or len(seen) >= MAX_PICTURES or len(page.picture) > MAX_PICTURE
                    or size > MAX_PICTURES_SIZE):  # a logo on every page is shown once
                size -= len(page.picture)
                if not page.lines:
                    continue
                page.picture, page.mime = None, ""
            else:
                seen.add(mark)
        kept.append(page)
    return kept[:MAX_PAGES]
