"""Turn an uploaded file into plain text (PowerPoint, Word, PDF, Excel, OpenDocument, web pages, text; photos and scanned PDFs via the AI)."""
import io
import zipfile

from . import ai, office

MAX_BYTES = 10 * 1024 * 1024
IMAGE_TYPES = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}


MAX_UNPACKED = 60 * 1024 * 1024  # an office file is a zip: a tiny one can unpack to gigabytes


# Formats from before 2007, and ones only their own app can open: say how to bring them in.
OLD = {".ppt": "PowerPoint", ".pps": "PowerPoint", ".doc": "Word", ".xls": "Excel", ".key": "Keynote", ".pages": "Pages", ".numbers": "Numbers"}


class NotesError(Exception):
    pass


def _looks_like(ext: str, data: bytes) -> bool:
    """A name proves nothing, so the first bytes must fit it too."""
    if ext == ".pdf":
        return b"%PDF-" in data[:1024]
    if ext == ".docx" or ext in office.ZIPPED:
        return data.startswith(b"PK\x03\x04")
    if ext in (".jpg", ".jpeg"):
        return data.startswith(b"\xff\xd8\xff")
    if ext == ".png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if ext == ".webp":
        return data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    return b"\x00" not in data[:4096]  # text


def _marked(text: str, style: str) -> str:
    """Keeps what Word says about a paragraph: a heading, or a point in a list."""
    return f"# {text}" if style.startswith(("Heading", "Title")) else f"- {text}" if style.startswith("List") else text


def _unpacks(data: bytes) -> None:
    if sum(f.file_size for f in zipfile.ZipFile(io.BytesIO(data)).infolist()) > MAX_UNPACKED:
        raise NotesError("That file is too big once it is opened. Save it with smaller pictures, or as a PDF.")


def extract_text(filename: str, data: bytes) -> str:
    if not data:
        raise NotesError("The uploaded file is empty.")
    if len(data) > MAX_BYTES:
        raise NotesError("File is too big — upload something under 10 MB.")
    name = (filename or "").lower()
    ext = name[name.rfind("."):] if "." in name else ""
    if ext in OLD:
        raise NotesError(f"That is a file only {OLD[ext]} can open. In {OLD[ext]}, save it as a PDF and add that.")
    if ext in (".txt", ".md", ".docx", ".pdf", *office.ZIPPED, *office.FLAT, *IMAGE_TYPES) and not _looks_like(ext, data):
        raise NotesError(f"That file isn't really a {ext[1:].upper()} file. Save it again and upload the new copy.")
    if ext in (".txt", ".md"):
        return office.plain(data)
    if ext in office.ZIPPED or ext in office.FLAT:
        try:
            if ext in office.ZIPPED:
                _unpacks(data)
            slides = office.slides(ext, data)
        except NotesError:
            raise
        except Exception as e:
            raise NotesError("Could not open that file. Save it as a PDF and add that.") from e
        text = "\n\n".join(s.text + (f"\n{s.said}" if s.said else "") for s in slides).strip()
        if text:
            return text
        photo = next((p for s in slides for p in s.pictures), b"")  # slides that are only pictures
        if photo[:2] == b"\xff\xd8" or photo[:4] == b"\x89PNG":
            return ai.transcribe(photo, "image/png" if photo[:4] == b"\x89PNG" else "image/jpeg")
        raise NotesError("There are no words in that file.")
    if ext == ".docx":
        from docx import Document
        try:
            _unpacks(data)
            doc = Document(io.BytesIO(data))
        except NotesError:
            raise
        except Exception as e:
            raise NotesError("Could not open that Word file.") from e
        parts = [_marked(p.text.strip(), p.style.name if p.style else "") for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            parts += [" | ".join(c.text.strip() for c in row.cells) for row in table.rows]
        return "\n".join(parts)
    if ext == ".pdf":
        from pypdf import PdfReader
        try:
            text = "\n".join((p.extract_text() or "") for p in PdfReader(io.BytesIO(data)).pages[:40])
        except Exception as e:
            raise NotesError("Could not open that PDF.") from e
        if len(text.strip()) >= 50:
            return text
        return ai.transcribe(data, "application/pdf")  # scanned PDF
    if ext in IMAGE_TYPES:
        return ai.transcribe(data, IMAGE_TYPES[ext])
    raise NotesError("Add a PDF, PowerPoint, Word, Excel or text file, or a photo (JPG/PNG) of your notes.")
