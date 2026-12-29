"""Pydantic schemas. The LLM's lesson JSON must pass `Lesson` before anything reaches the classroom."""
import re
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, BeforeValidator, Field, field_validator, model_validator

from .library import MODELS

Short = Annotated[str, Field(min_length=1, max_length=160)]


class FlowNode(BaseModel):
    id: Annotated[str, Field(pattern=r"^[A-Za-z0-9_]{1,24}$")]
    label: Annotated[str, Field(min_length=1, max_length=40)]
    detail: Annotated[str, Field(max_length=140)] = ""  # what the notes say about this step, shown when it is touched


class FlowEdge(BaseModel):
    source: str = Field(alias="from")
    target: str = Field(alias="to")
    label: Annotated[str, Field(max_length=25)] = ""
    model_config = {"populate_by_name": True}


class FlowchartVisual(BaseModel):
    type: Literal["flowchart"]
    nodes: Annotated[list[FlowNode], Field(min_length=2, max_length=8)]
    edges: Annotated[list[FlowEdge], Field(max_length=12)] = []

    @model_validator(mode="after")
    def edges_point_to_nodes(self):
        ids = {n.id for n in self.nodes}
        self.edges = [e for e in self.edges if e.source in ids and e.target in ids]
        return self


class ChartVisual(BaseModel):
    type: Literal["chart"]
    chart_type: Literal["bar", "line"] = "bar"
    title: Annotated[str, Field(max_length=60)] = ""
    labels: Annotated[list[Annotated[str, Field(max_length=24)]], Field(min_length=2, max_length=8)]
    values: Annotated[list[float], Field(min_length=2, max_length=8)]
    unit: Annotated[str, Field(max_length=16)] = ""

    @model_validator(mode="after")
    def same_length(self):
        if len(self.labels) != len(self.values):
            raise ValueError("labels and values must have the same length")
        return self


class Fact(BaseModel):
    emoji: Annotated[str, Field(max_length=4)] = "•"
    text: Annotated[str, Field(min_length=1, max_length=90)]


class KeyFactsVisual(BaseModel):
    type: Literal["keyfacts"]
    facts: Annotated[list[Fact], Field(min_length=2, max_length=5)]


_FORMULA_TOKEN = re.compile(r"\s*(Math\.(?:sin|cos|tan|sqrt|pow|PI|abs|log|exp)|x|\d+(?:\.\d+)?|[+\-*/(),])")


def is_safe_formula(formula: str) -> bool:
    """Only x, numbers, arithmetic and a few Math functions: the browser evaluates this."""
    if not formula or len(formula) > 120:
        return False
    pos = 0
    while pos < len(formula):
        m = _FORMULA_TOKEN.match(formula, pos)
        if not m:
            return False
        pos = m.end()
    return True


class SliderVisual(BaseModel):
    type: Literal["slider"]
    label: Annotated[str, Field(max_length=40)]
    unit: Annotated[str, Field(max_length=10)] = ""
    min: float = 0
    max: float = 100
    value: float = 50
    formula: str
    result_label: Annotated[str, Field(max_length=40)]
    result_unit: Annotated[str, Field(max_length=10)] = ""

    @field_validator("formula")
    @classmethod
    def formula_is_safe(cls, v: str) -> str:
        if not is_safe_formula(v):
            raise ValueError(f"unsafe formula: {v!r}")
        return v

    @model_validator(mode="after")
    def range_ok(self):
        if self.max <= self.min:
            raise ValueError("max must be greater than min")
        self.value = min(max(self.value, self.min), self.max)
        return self


class CycleStep(BaseModel):
    label: Annotated[str, Field(min_length=1, max_length=30)]
    detail: Annotated[str, Field(max_length=70)] = ""


class CycleVisual(BaseModel):
    """A process that loops (water cycle, Krebs cycle, PDCA): drawn as a ring the board animates around."""
    type: Literal["cycle"]
    title: Annotated[str, Field(max_length=40)] = ""
    steps: Annotated[list[CycleStep], Field(min_length=3, max_length=6)]


class CompareSide(BaseModel):
    title: Annotated[str, Field(min_length=1, max_length=30)]
    points: Annotated[list[Annotated[str, Field(min_length=1, max_length=70)]], Field(min_length=2, max_length=5)]


class CompareVisual(BaseModel):
    """Two ideas side by side (mitosis vs meiosis, TCP vs UDP)."""
    type: Literal["compare"]
    left: CompareSide
    right: CompareSide


class TimelineEvent(BaseModel):
    when: Annotated[str, Field(min_length=1, max_length=16)]
    label: Annotated[str, Field(min_length=1, max_length=70)]


class TimelineVisual(BaseModel):
    """Events or stages in order (history, a reaction's stages, a software lifecycle)."""
    type: Literal["timeline"]
    events: Annotated[list[TimelineEvent], Field(min_length=3, max_length=6)]


def _onto_sheet(v):
    """A point a little over the edge is still a good drawing, so bring it back instead of refusing the lesson."""
    return v if not isinstance(v, (int, float)) else 0 if v < 0 else 100 if v > 100 else v


Percent = Annotated[float, BeforeValidator(_onto_sheet), Field(ge=0, le=100)]


class Shape(BaseModel):
    """One shape on a 100 x 100 sheet, x to the right and y down."""
    kind: Literal["circle", "line", "area", "dots"]
    points: Annotated[list[Annotated[list[Percent], Field(min_length=2, max_length=2)]], Field(min_length=1, max_length=40)]
    r: Annotated[float, Field(gt=0, le=50)] = 4       # circle and dots
    ry: Annotated[float, Field(gt=0, le=50)] | None = None  # makes a circle an ellipse
    width: Annotated[float, Field(gt=0, le=14)] = 2   # line
    curved: bool = True
    outline: bool = False

    @model_validator(mode="after")
    def enough_points(self):
        need = {"circle": 1, "dots": 1, "line": 2, "area": 3}[self.kind]
        if len(self.points) < need:
            raise ValueError(f"a {self.kind} needs at least {need} points")
        return self


class DrawingPart(BaseModel):
    name: Annotated[str, Field(min_length=1, max_length=28)]
    colour: Literal["yellow", "blue", "pink", "purple", "green", "grey"] = "grey"
    shapes: Annotated[list[Shape], Field(min_length=1, max_length=16)]
    note: Annotated[str, Field(max_length=140)] = ""  # what the notes say about it, shown when the part is touched


class DrawingVisual(BaseModel):
    """A thing with a shape (a leaf, a heart, a circuit): named parts the browser draws in coloured grains."""
    type: Literal["drawing"]
    parts: Annotated[list[DrawingPart], Field(min_length=2, max_length=8)]


class ModelPart(BaseModel):
    name: Annotated[str, Field(min_length=1, max_length=40)]
    note: Annotated[str, Field(min_length=1, max_length=140)]


class ModelVisual(BaseModel):
    """One of the site's own 3D models, with what the notes say about the parts this idea needs."""
    type: Literal["model"]
    id: str
    parts: Annotated[list[ModelPart], Field(min_length=1, max_length=12)]

    @model_validator(mode="before")
    @classmethod
    def known_parts(cls, data):
        """Keep the parts the model really has, spelled as it spells them. An unknown model is refused."""
        if not isinstance(data, dict) or data.get("id") not in MODELS:
            raise ValueError("no such model")
        names, kept = {n.lower().removeprefix("the "): n for n in MODELS[data["id"]]}, {}
        for part in data.get("parts") or []:
            name = names.get(str(part.get("name", "")).lower().removeprefix("the ")) if isinstance(part, dict) else None
            if name and name not in kept:
                kept[name] = {"name": name, "note": part.get("note", "")}
        return {**data, "parts": list(kept.values())}


Visual = Annotated[FlowchartVisual | ChartVisual | KeyFactsVisual | SliderVisual | CycleVisual | CompareVisual
                   | TimelineVisual | DrawingVisual | ModelVisual, Field(discriminator="type")]


class MCQ(BaseModel):
    question: Short
    options: Annotated[list[Annotated[str, Field(min_length=1, max_length=80)]], Field(min_length=4, max_length=4)]
    answer_index: Annotated[int, Field(ge=0, le=3)]
    why: Annotated[str, Field(max_length=160)] = ""


class Scene(BaseModel):
    title: Annotated[str, Field(min_length=1, max_length=60)]
    story: Annotated[str, Field(min_length=1, max_length=450)]
    analogy: Annotated[str, Field(max_length=200)] = ""
    visual: Visual
    mcqs: Annotated[list[MCQ], Field(min_length=1, max_length=2)]


class Lesson(BaseModel):
    topic: Annotated[str, Field(min_length=1, max_length=80)]
    scenes: Annotated[list[Scene], Field(min_length=2, max_length=6)]
    summary_notes: Annotated[list[Annotated[str, Field(max_length=200)]], Field(min_length=3, max_length=8)]


# ---------- API payloads ----------

class ClassroomCreate(BaseModel):
    title: Annotated[str, Field(min_length=1, max_length=120)] = "My class"
    website: Annotated[str, Field(max_length=200)] = ""  # honeypot: hidden in the form, bots fill it
    code: Annotated[str, Field(pattern=r"^([A-HJ-NP-Z2-9]{6})?$")] = ""  # picked by a browser that already shows a ready lesson; used if free


class ClassroomCreated(BaseModel):
    code: str
    title: str
    teacher_token: str


class ClassroomInfo(BaseModel):
    code: str
    title: str
    current_scene: int
    has_lesson: bool


class LessonOut(BaseModel):
    code: str
    engine: str
    lesson: Lesson
    chunks_indexed: int = 0
    lesson_id: int = 0
    writing: bool = False  # more scenes are on their way
    note_pages: int = 0  # pages of the teacher's own notes, for the whiteboard


# The languages a student can read and ask in. The same list is in frontend/lib/language.ts.
Lang = Literal["en", "hi", "bn", "mr", "te", "ta", "gu", "ur", "kn", "or", "ml", "pa"]


class AskIn(BaseModel):
    student: Annotated[str, Field(min_length=1, max_length=40)]
    question: Annotated[str, Field(min_length=3, max_length=500)]
    lang: Lang = "en"


class Source(BaseModel):
    position: int
    text: str
    score: float


class AskOut(BaseModel):
    answer: str
    sources: list[Source]


# ---------- GenAI: explain-another-way and after-class insights ----------

ExplainStyle = Literal["simpler", "example", "exam"]


class ExplainIn(BaseModel):
    scene: Annotated[int, Field(ge=0, le=5)]
    style: ExplainStyle = "simpler"
    lang: Lang = "en"


class ExplainOut(BaseModel):
    style: ExplainStyle
    text: str
    engine: str


class Struggle(BaseModel):
    concept: Annotated[str, Field(min_length=1, max_length=80)]
    evidence: Annotated[str, Field(max_length=200)] = ""
    fix: Annotated[str, Field(max_length=220)] = ""


class DoubtTheme(BaseModel):
    theme: Annotated[str, Field(min_length=1, max_length=80)]
    count: Annotated[int, Field(ge=0)] = 1


class Insights(BaseModel):
    """The AI's after-class read of quiz answers, doubts and 'I'm lost' signals. Validated like the lesson."""
    headline: Annotated[str, Field(min_length=1, max_length=200)]
    went_well: Annotated[list[Annotated[str, Field(max_length=200)]], Field(max_length=5)] = []
    struggled: Annotated[list[Struggle], Field(max_length=5)] = []
    doubt_themes: Annotated[list[DoubtTheme], Field(max_length=5)] = []
    next_class: Annotated[list[Annotated[str, Field(max_length=220)]], Field(min_length=1, max_length=5)]


class InsightsOut(BaseModel):
    engine: str
    accuracy: float | None  # share of checkpoint answers that were correct, 0..1
    answers: int
    students: int
    insights: Insights


# ---------- Teacher cue cards and the revision challenge round ----------

class Cue(BaseModel):
    """The prompter's card for one scene: what to say, what to ask the room, what to watch for."""
    say: Annotated[list[Annotated[str, Field(min_length=1, max_length=150)]], Field(min_length=1, max_length=3)]
    ask: Annotated[str, Field(min_length=1, max_length=180)]
    watch_for: Annotated[str, Field(min_length=1, max_length=180)]


class CueIn(BaseModel):
    scene: Annotated[int, Field(ge=0, le=5)]


class CueOut(BaseModel):
    scene: int
    engine: str
    cue: Cue


class ChallengeOut(BaseModel):
    engine: str
    questions: Annotated[list[MCQ], Field(min_length=3, max_length=5)]


# ---------- The learning loop: student progress and the teacher's overview ----------

class ReviewIn(BaseModel):
    student: Annotated[str, Field(max_length=40)] = "Student"
    lesson_id: Annotated[int, Field(ge=1, le=2**31 - 1)]
    scene: Annotated[int, Field(ge=0, le=5)]
    question: Annotated[int, Field(ge=0, le=1)]
    choice: Annotated[int, Field(ge=0, le=3)]


class ReviewOut(BaseModel):
    correct: bool
    back_in_days: int  # 0: again in this sitting


class CoachIn(BaseModel):
    lesson_id: Annotated[int, Field(ge=1, le=2**31 - 1)]
    scene: Annotated[int, Field(ge=0, le=5)]
    question: Annotated[int, Field(ge=0, le=1)]
    choice: Annotated[int, Field(ge=0, le=3)]


class Coach(BaseModel):
    """What the wrong option mixes up, and a new question that tests the same idea."""
    mixup: Annotated[str, Field(min_length=1, max_length=400)]
    question: MCQ | None = None


class CoachOut(Coach):
    engine: str


class PlanCard(BaseModel):
    """One question to revise now, with the scene it came from so a miss can be re-read on the spot."""
    code: str
    lesson_id: int
    topic: str
    scene: int
    question: int
    concept: str
    reason: Literal["missed", "lost", "due"]
    box: int
    mcq: MCQ
    story: str
    analogy: str
    visual: Visual | None = None


class StudentConcept(BaseModel):
    concept: str
    topic: str
    code: str
    status: Literal["shaky", "building", "solid"]
    missed: bool
    lost: bool
    visual: Visual | None = None  # the picture from class, shown as clear as the topic is


class LessonProgress(BaseModel):
    code: str
    title: str
    topic: str
    taught_at: datetime
    questions: int
    first_right: int
    now_right: int


class MyMark(BaseModel):
    title: str
    topic: str
    mark: float
    out_of: int
    note: str
    given_at: datetime


class ProgressOut(BaseModel):
    name: str
    due: list[PlanCard]
    due_total: int
    next_due: datetime | None
    concepts: list[StudentConcept]
    lessons: list[LessonProgress]
    marks: list[MyMark] = []


class ClassKey(BaseModel):
    code: Annotated[str, Field(min_length=1, max_length=8)]
    token: Annotated[str, Field(min_length=1, max_length=100)]


class OverviewIn(BaseModel):
    classes: Annotated[list[ClassKey], Field(max_length=50)] = []  # classes made without an account


class ClassTopic(BaseModel):
    code: str
    title: str
    answers: int
    right: int
    lost: int


class TopicRow(BaseModel):
    concept: str
    topic: str
    answers: int  # first answers in class
    right: int
    lost: int
    revised: int  # class answers that were revised later; before/after count right answers among those
    before: int
    after: int
    classes: list[ClassTopic]
    visual: Visual | None = None


class StudentRow(BaseModel):
    name: str
    status: Literal["help", "watch", "early", "ok"]
    lessons: int
    answered: int  # in class
    right: int
    cards: int     # every question seen, in class or in revision
    now_right: int
    lost: int
    revised: int
    weak: list[str]


class TaughtLesson(BaseModel):
    code: str
    lesson_id: int
    title: str
    topic: str
    taught_at: datetime
    students: int
    answers: int
    first_right: int
    now_right: int
    revised: int


class OverviewOut(BaseModel):
    classes: int
    topics: list[TopicRow]
    students: list[StudentRow]
    lessons: list[TaughtLesson]


Password = Annotated[str, Field(min_length=8, max_length=128)]
AnyPassword = Annotated[str, Field(min_length=1, max_length=128)]
Email = Annotated[str, Field(min_length=3, max_length=254)]


class SignUpIn(BaseModel):
    name: Annotated[str, Field(min_length=1, max_length=40)]
    email: Email
    password: Password
    role: Literal["teacher", "student"]
    website: str = ""  # honeypot


Code = Annotated[str, Field(max_length=20)]  # six digits from the app, or a backup code


class LoginIn(BaseModel):
    email: Email
    password: AnyPassword
    code: Code = ""  # only when two-step sign-in is on


class ResetIn(BaseModel):
    email: Email
    recovery_code: Annotated[str, Field(min_length=1, max_length=40)]
    new_password: Password
    code: Code = ""


class PasswordIn(BaseModel):
    password: AnyPassword


class CodeIn(BaseModel):
    code: Code


class TwoStepOffIn(PasswordIn):
    code: Code


class TwoStepStart(BaseModel):
    secret: str
    uri: str  # what the QR code holds


class BackupCodes(BaseModel):
    account: "AccountOut"
    backup_codes: list[str]


class PasswordChangeIn(PasswordIn):
    new_password: Password


class NameIn(BaseModel):
    name: Annotated[str, Field(min_length=1, max_length=40)]


class AccountOut(BaseModel):
    name: str
    email: str
    role: Literal["teacher", "student"]
    two_step: bool = False


class SignedIn(BaseModel):
    account: AccountOut
    access_token: str
    expires_in: int
    recovery_code: str | None = None  # only right after sign-up or a reset


class MyClass(BaseModel):
    code: str
    title: str
    created_at: datetime
    lessons: int


class DeviceOut(BaseModel):
    id: int
    device: str
    signed_in: datetime
    last_seen: datetime
    here: bool  # the browser that is asking


class ActivityOut(BaseModel):
    at: datetime
    event: str
    detail: str


class ClaimIn(BaseModel):
    student_key: Annotated[str, Field(max_length=40)] | None = None
    classes: Annotated[list[ClassKey], Field(max_length=50)] = []


class ClaimOut(BaseModel):
    classes: int
    answers: int


# ---------- whiteboard ----------

BLANK_PAGE = r"w[1-9]"
NOTE_PAGE = r"n[1-9][0-9]?"  # a page of the teacher's own notes
Pigment = Literal["ink", "haldi", "mor", "rani", "jamun", "patta"]


class Stroke(BaseModel):
    """One mark on a sheet 900 units high: 1200 wide, or 1600 where the board has a margin to write in. `p` is x, y, x, y...; a shape has two points and a word has one."""
    id: Annotated[str, Field(pattern=r"^[A-Za-z0-9]{4,16}$")]
    t: Literal["pen", "marker", "line", "arrow", "box", "circle", "text"]
    c: Pigment
    w: Annotated[int, Field(ge=1, le=3)]
    p: Annotated[list[Annotated[int, Field(ge=0, le=1600)]], Field(min_length=2, max_length=1200)]
    text: Annotated[str, Field(max_length=120)] | None = None

    @model_validator(mode="after")
    def whole(self):
        if len(self.p) % 2 or (self.t == "text") != bool(self.text and self.text.strip()):
            raise ValueError("a stroke needs x, y pairs, and only a text stroke has words")
        return self


class Strokes(BaseModel):
    def dump(self) -> dict:
        return self.model_dump(exclude_none=True)


class InkIn(Strokes):
    lesson_id: Annotated[int, Field(ge=1, le=2**31 - 1)]
    page: Annotated[str, Field(pattern=rf"^(s[0-9]|{BLANK_PAGE}|{NOTE_PAGE})$")]
    add: Annotated[list[Stroke], Field(max_length=800)] = []
    remove: Annotated[list[Annotated[str, Field(max_length=16)]], Field(max_length=800)] = []
    by: Annotated[str, Field(max_length=16)] = ""  # the screen that drew it, which already shows it


class InkOut(BaseModel):
    lesson_id: int
    page: str
    pages: dict[str, list[dict]]


class NotePageOut(BaseModel):
    n: int
    lines: list[dict[str, str]]  # {"k": "h" | "li" | "p", "t": text}
    picture: str = ""  # a data URL


class TaskIn(BaseModel):
    prompt: Annotated[str, Field(min_length=3, max_length=160)]
    scene: Annotated[int, Field(ge=0, le=9)] = 0


class TaskPatch(BaseModel):
    open: bool | None = None
    show: Annotated[int, Field(ge=0, le=2**31 - 1)] | None = None


class SketchIn(Strokes):
    student: Annotated[str, Field(max_length=40)] = ""
    strokes: Annotated[list[Stroke], Field(max_length=400)]


class SketchOut(Strokes):
    id: int
    student: str
    strokes: list[dict]


class TaskOut(BaseModel):
    id: int
    scene: int
    prompt: str
    open: bool
    shown: list[dict] | None = None
    sketches: list[SketchOut] = []


class SketchCheckIn(BaseModel):
    scene: Annotated[int, Field(ge=0, le=9)]
    prompt: Annotated[str, Field(max_length=160)] = ""
    image: Annotated[str, Field(min_length=100, max_length=560_000)]  # a JPEG in base64


class SketchCheck(BaseModel):
    """What a drawing shows, what it leaves out, and one thing to do next."""
    got: Annotated[list[Short], Field(max_length=5)] = []
    missing: Annotated[list[Short], Field(max_length=5)] = []
    next: Annotated[str, Field(min_length=1, max_length=300)]


class SketchCheckOut(SketchCheck):
    engine: str


# ---------- activity and marks (marks.py) ----------

class MarkLesson(BaseModel):
    id: int
    topic: str
    taught_at: datetime


class MarkRow(BaseModel):
    ref: str  # this student on this lesson's page; not their id
    name: str
    answered: int
    right: int  # the first time
    fixed: int  # wrong at first, right at least 12 hours later
    lost: int
    asked: int
    drawings: int
    last_answer: datetime | None
    suggested: float | None  # None: too few answers to suggest anything
    mark: float | None
    note: str


class MarksOut(BaseModel):
    title: str
    lesson_id: int
    topic: str
    out_of: int
    questions: int
    lessons: list[MarkLesson]
    students: list[MarkRow]


class MarkIn(BaseModel):
    ref: Annotated[str, Field(min_length=16, max_length=16)]
    mark: Annotated[float, Field(ge=0, le=10, multiple_of=0.5, allow_inf_nan=False)] | None  # None takes it back
    note: Annotated[str, Field(max_length=200)] = ""

    @field_validator("note")
    @classmethod
    def plain(cls, v: str) -> str:
        return " ".join("".join(c if c.isprintable() else " " for c in v).split())


class MarksIn(BaseModel):
    lesson_id: Annotated[int, Field(ge=1, le=2**31 - 1)]
    marks: Annotated[list[MarkIn], Field(min_length=1, max_length=500)]


class WorkAnswer(BaseModel):
    concept: str
    question: str
    answer: str
    chosen: str  # their answer in class; "" when they only answered while revising
    result: Literal["right", "fixed", "wrong", "none"]
    tries: int


class WorkDrawing(BaseModel):
    prompt: str
    strokes: list[dict]


class StudentWork(BaseModel):
    answers: list[WorkAnswer]
    lost: list[str]
    asked: list[str]
    drawings: list[WorkDrawing]
