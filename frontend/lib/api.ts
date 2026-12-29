import { accessToken, currentAccount, dropAccess } from "./account";
import type { Stroke } from "./ink";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");
export const WS_URL = API_URL.replace(/^http/, "ws");

export type FlowNode = { id: string; label: string; detail?: string };
export type FlowEdge = { from: string; to: string; label?: string };
export type DrawnShape = { kind: "circle" | "line" | "area" | "dots"; points: number[][]; r: number; ry: number | null; width: number; curved: boolean; outline: boolean };
/** One of the 3D models (lib/models.ts), with what the lesson says about the parts it needs. */
export type ModelVisual = { type: "model"; id: string; parts: { name: string; note: string }[] };
export type Visual =
  | { type: "flowchart"; nodes: FlowNode[]; edges: FlowEdge[] }
  | { type: "chart"; chart_type: "bar" | "line"; title: string; labels: string[]; values: number[]; unit: string }
  | { type: "keyfacts"; facts: { emoji: string; text: string }[] }
  | { type: "slider"; label: string; unit: string; min: number; max: number; value: number; formula: string;
      result_label: string; result_unit: string }
  | { type: "cycle"; title: string; steps: { label: string; detail: string }[] }
  | { type: "compare"; left: { title: string; points: string[] }; right: { title: string; points: string[] } }
  | { type: "drawing"; parts: { name: string; colour: "yellow" | "blue" | "pink" | "purple" | "green" | "grey"; shapes: DrawnShape[]; note?: string }[] }
  | ModelVisual
  | { type: "timeline"; events: { when: string; label: string }[] };
export type MCQ = { question: string; options: string[]; answer_index: number; why: string };
export type Scene = { title: string; story: string; analogy: string; visual: Visual; mcqs: MCQ[] };
export type Lesson = { topic: string; scenes: Scene[]; summary_notes: string[] };
export type LessonOut = { code: string; engine: string; lesson: Lesson; chunks_indexed: number; lesson_id: number; writing?: boolean /* more scenes are on their way */; note_pages?: number /* pages of the teacher's own notes */ };
export type AskOut = { answer: string; sources: { position: number; text: string; score: number }[] };
export type ExplainStyle = "simpler" | "example" | "exam";
export type ExplainOut = { style: ExplainStyle; text: string; engine: string };
export type Insights = {
  headline: string;
  went_well: string[];
  struggled: { concept: string; evidence: string; fix: string }[];
  doubt_themes: { theme: string; count: number }[];
  next_class: string[];
};
export type InsightsOut = { engine: string; accuracy: number | null; answers: number; students: number; insights: Insights };
export type Report = {
  students: { name: string; answered: number; correct: number }[];
  doubts: { student: string; question: string; answer: string }[];
  questions: { scene: number; question: number; counts: number[] }[];
  lost: Record<string, number>;
};

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

/** The first thing a form got wrong, in words, from FastAPI's list of what it refused. */
function invalid(detail: unknown): string | null {
  const first = Array.isArray(detail) ? (detail[0] as { loc?: unknown[]; msg?: string }) : null;
  if (!first?.msg) return null;
  const field = String(first.loc?.at(-1) ?? "").replace(/_/g, " "), said = first.msg.replace(/^Value error, /, "");
  return !field || field === "body" ? said : `${field[0].toUpperCase()}${field.slice(1)}: ${said[0].toLowerCase()}${said.slice(1)}.`;
}
/** Waits longer each time, and never quite the same, so a whole class doesn't come back at the same instant. */
const backoff = (attempt: number) => sleep(1500 * 2 ** attempt * (0.7 + Math.random() * 0.6));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Fetch JSON from the API. The free Render backend sleeps when idle and takes up to a minute to wake,
 * so network failures on GETs are retried with backoff instead of surfacing as a crash.
 * Someone signed in is identified by their access token; `guest` skips that for calls that need nobody.
 */
export function api<T>(path: string, init?: Init): Promise<T> {
  // Two parts of a page asking for the same thing at the same moment share one request.
  if ((init?.method || "GET").toUpperCase() !== "GET" || init?.signal) return ask<T>(path, init);
  const same = `${path} ${JSON.stringify(init?.headers ?? {})} ${!!init?.guest} ${currentAccount()?.email ?? ""}`;
  const running = asking.get(same) as Promise<T> | undefined;
  if (running) return running;
  const mine = ask<T>(path, init).finally(() => asking.delete(same));
  asking.set(same, mine);
  return mine;
}
type Init = RequestInit & { timeoutMs?: number; retries?: number; guest?: boolean };
const asking = new Map<string, Promise<unknown>>();
/** For a POST that may be sent again: the server does it once, however often it arrives. */
export const once = () => ({ "Idempotency-Key": crypto.randomUUID() });

async function ask<T>(path: string, init?: Init): Promise<T> {
  const method = (init?.method || "GET").toUpperCase();
  const retries = init?.retries ?? (method === "GET" ? 4 : 0);
  let renewed = false;
  for (let attempt = 0; ; attempt++) {
    const token = init?.guest ? null : await accessToken();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), init?.timeoutMs ?? 90_000);
    let res: Response;
    try {
      res = await fetch(`${API_URL}${path}`, {
        ...init, signal: ctrl.signal, headers: { ...(init?.headers as Record<string, string>), ...(token && { Authorization: `Bearer ${token}` }) },
      });
    } catch {
      clearTimeout(timer);
      if (attempt < retries) { await backoff(attempt); continue; }
      throw new Error("Can't reach the MindStage server. It may be waking up; try again in a few seconds.");
    }
    clearTimeout(timer);
    if ((res.status === 502 || res.status === 503) && attempt < retries) { await backoff(attempt); continue; }
    if (res.status === 401 && token && !renewed) { renewed = true; dropAccess(); continue; }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(typeof body.detail === "string" ? body.detail : invalid(body.detail) ?? (res.status >= 500 ? "Something went wrong on the server. Try again in a moment." : `That didn't work (${res.status}). Try again.`), res.status);
    return body as T;
  }
}

export const tokenKey = (code: string) => `mindstage-teacher-${code}`;

export type ReviewOut = { correct: boolean; back_in_days: number };
export type PlanCard = {
  code: string; lesson_id: number; topic: string; scene: number; question: number; concept: string;
  reason: "missed" | "lost" | "due"; box: number; mcq: MCQ; story: string; analogy: string;
  visual?: Visual | null; // missing on progress saved by an older version
};
export type Progress = {
  name: string;
  due: PlanCard[];
  due_total: number;
  next_due: string | null;
  concepts: { concept: string; topic: string; code: string; status: "shaky" | "building" | "solid"; missed: boolean; lost: boolean; visual?: Visual | null }[];
  lessons: { code: string; title: string; topic: string; taught_at: string; questions: number; first_right: number; now_right: number }[];
  marks?: { title: string; topic: string; mark: number; out_of: number; note: string; given_at: string }[]; // missing on progress saved by an older version
};
/** One student in one lesson: what they did, the mark the rule suggests, and the mark the teacher saved. */
export type MarkRow = {
  ref: string; name: string; answered: number; right: number; fixed: number; lost: number; asked: number; drawings: number;
  last_answer: string | null; suggested: number | null; mark: number | null; note: string;
};
export type Marks = {
  title: string; lesson_id: number; topic: string; out_of: number; questions: number;
  lessons: { id: number; topic: string; taught_at: string }[]; students: MarkRow[];
};
export type StudentWork = {
  answers: { concept: string; question: string; answer: string; chosen: string; result: "right" | "fixed" | "wrong" | "none"; tries: number }[];
  lost: string[]; asked: string[]; drawings: { prompt: string; strokes: Stroke[] }[];
};
export type TopicRow = {
  concept: string; topic: string; answers: number; right: number; lost: number; revised: number; before: number; after: number;
  classes: { code: string; title: string; answers: number; right: number; lost: number }[];
  visual?: Visual | null;
};
export type StudentRow = {
  name: string; status: "help" | "watch" | "early" | "ok"; lessons: number; answered: number; right: number;
  cards: number; now_right: number; lost: number; revised: number; weak: string[];
};
export type Overview = {
  classes: number;
  topics: TopicRow[];
  students: StudentRow[];
  lessons: { code: string; lesson_id?: number; title: string; topic: string; taught_at: string; students: number; answers: number;
    first_right: number; now_right: number; revised: number }[];
};

export const sendReview = (code: string, key: string, body: { student: string; lesson_id: number; scene: number; question: number; choice: number }) =>
  api<ReviewOut>(`/api/classrooms/${code}/review`, {
    method: "POST", headers: { "Content-Type": "application/json", "x-student-key": key, ...once() }, body: JSON.stringify(body), retries: 3,
  });

export type CoachOut = { mixup: string; question: MCQ | null; engine: string };
