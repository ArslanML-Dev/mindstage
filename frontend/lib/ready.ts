import { api, once, type LessonOut } from "./api";
import { rememberClass } from "./classes";
import { keepLesson } from "./keep";
import topics from "./ready-topics.json";

/**
 * Lessons that are already written (public/ready, the same files as backend/app/ready_lessons). One opens the moment it is asked for,
 * from files that are already here; the class behind it is made on the server meanwhile, however long that takes to wake.
 */
const SMALL = new Set("the a an of in our and how why what is are do does to me explain about work works".split(" "));
/** The same rule as `plain` in backend/app/ready.py: "How does the heart beat?" and "how the heart beats" are one topic. */
const plain = (t: string) => (t.toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? []).filter((w) => !SMALL.has(w)).map((w) => w.replace(/s$/, "")).join(" ");
const KNOWN = new Map(Object.entries(topics).flatMap(([id, names]) => names.map((n) => [plain(n), id] as const)));
export const readyFor = (topic: string) => KNOWN.get(plain(topic));

type Opening = { topic: string; key: string };
const KEY = "mindstage-opening-";
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // the letters a class code is made of (backend: ClassroomCreate.code)

/** Puts the lesson on this device under a class code of its own, and returns the code. */
export async function openReady(id: string, topic: string): Promise<string> {
  const res = await fetch(`/ready/${id}.json`);
  if (!res.ok) throw new Error("not here");
  const { lesson } = (await res.json()) as { lesson: LessonOut["lesson"] };
  const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => LETTERS[b % LETTERS.length]).join("");
  localStorage.setItem(KEY + code, JSON.stringify({ topic, key: crypto.randomUUID() } satisfies Opening));
  keepLesson(code, { code, engine: "ready", lesson: { ...lesson, topic: topic || lesson.topic }, chunks_indexed: 0, lesson_id: 0, note_pages: 0 });
  return code;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Makes the class on the server for a lesson that is already on the board. Keeps trying until it is done or `stopped`. */
export async function bringOnline(code: string, stopped: () => boolean): Promise<LessonOut | null> {
  let kept: Opening | null = null;
  try { kept = JSON.parse(localStorage.getItem(KEY + code) ?? "null"); } catch { /* storage blocked */ }
  if (!kept) return null;
  for (let pause = 3000; !stopped(); pause = Math.min(30_000, pause * 1.6)) {
    try {
      const room = await api<{ code: string; teacher_token: string }>("/api/classrooms", {
        method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": kept.key }, body: JSON.stringify({ title: kept.topic.slice(0, 120), code }), retries: 3,
      });
      rememberClass(room.code, kept.topic, room.teacher_token);
      const form = new FormData();
      form.append("topic", kept.topic.slice(0, 120));
      form.append("early", "true");
      const out = await api<LessonOut>(`/api/classrooms/${room.code}/lesson`, { method: "POST", headers: { "x-teacher-token": room.teacher_token, ...once() }, body: form, retries: 2 });
      localStorage.removeItem(KEY + code);
      const done = { ...out, code: room.code, writing: false }; // it is whole already
      keepLesson(room.code, done); // also when the board was closed in the meantime
      return done;
    } catch { await wait(pause); }
  }
  return null;
}
