"""Turn an uploaded file into plain text (text, .docx, text PDFs; photos/scanned PDFs via the AI)."""
import io
import zipfile

from . import ai

MAX_BYTES = 10 * 1024 * 1024
IMAGE_TYPES = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}


MAX_UNPACKED = 60 * 1024 * 1024  # a Word file is a zip: a tiny one can unpack to gigabytes


class NotesError(Exception):
    pass


def _looks_like(ext: str, data: bytes) -> bool:
    """A name proves nothing, so the first bytes must fit it too."""
    if ext == ".pdf":
        return b"%PDF-" in data[:1024]
    if ext == ".docx":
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


def extract_text(filename: str, data: bytes) -> str:
    if not data:
        raise NotesError("The uploaded file is empty.")
    if len(data) > MAX_BYTES:
        raise NotesError("File is too big — upload something under 10 MB.")
    name = (filename or "").lower()
    ext = name[name.rfind("."):] if "." in name else ""
    if ext in (".txt", ".md", ".docx", ".pdf", *IMAGE_TYPES) and not _looks_like(ext, data):
        raise NotesError(f"That file isn't really a {ext[1:].upper()} file. Save it again and upload the new copy.")
    if ext in (".txt", ".md"):
        return data.decode("utf-8", errors="ignore")
    if ext == ".docx":
        from docx import Document
        try:
            if sum(f.file_size for f in zipfile.ZipFile(io.BytesIO(data)).infolist()) > MAX_UNPACKED:
                raise NotesError("That Word file is too big once it is opened. Copy the text in instead.")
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
    raise NotesError("Upload a PDF, Word (.docx), text file, or a photo (JPG/PNG) of your notes.")
