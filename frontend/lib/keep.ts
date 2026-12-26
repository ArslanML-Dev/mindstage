import type { LessonOut } from "./api";
import type { Lang, Said } from "./language";

/** Lessons that were opened stay on this device, so they open again without internet. The oldest make room for new ones. */
const PRE = "mindstage-lesson-", MOST = 12;
type Kept = { at: number; data: LessonOut; said: Partial<Record<Lang, Said>> };

const read = (code: string): Kept | null => { try { const v = JSON.parse(localStorage.getItem(PRE + code.toUpperCase()) ?? "null"); return v?.data?.lesson?.scenes ? v : null; } catch { return null; } };
const codes = () => Object.keys(localStorage).filter((k) => k.startsWith(PRE)).map((k) => k.slice(PRE.length));
function write(code: string, kept: Kept) {
  try {
    const old = codes().filter((c) => c !== code.toUpperCase()).sort((a, b) => (read(b)?.at ?? 0) - (read(a)?.at ?? 0));
    for (const c of old.slice(MOST - 1)) localStorage.removeItem(PRE + c);
    localStorage.setItem(PRE + code.toUpperCase(), JSON.stringify(kept));
  } catch { /* storage full or blocked: the lesson needs internet next time */ }
}

export const keptLesson = (code: string) => read(code)?.data ?? null;
export const keptSaid = (code: string, lesson: number, lang: Lang) => { const s = read(code)?.said[lang]; return s?.lesson_id === lesson ? s : null; };
export const dropLesson = (code: string) => { try { localStorage.removeItem(PRE + code.toUpperCase()); } catch { /* storage blocked */ } };

/** Keeps a finished lesson, and asks the service worker for the pages that show it. */
export function keepLesson(code: string, data: LessonOut) {
  if (data.writing) return;
  const before = read(code);
  write(code, { at: Date.now(), data, said: before?.data.lesson_id === data.lesson_id ? before.said : {} });
  navigator.serviceWorker?.ready.then((sw) => sw.active?.postMessage({ keep: [`/class/${code}`, `/class/${code}/story`, `/class/${code}/revise`, `/class/${code}/handout`, `/board/${code}`] })).catch(() => { /* no service worker here */ });
}
export function keepSaid(code: string, said: Said) {
  const kept = read(code);
  if (kept?.data.lesson_id === said.lesson_id) write(code, { ...kept, said: { ...kept.said, [said.lang]: said } });
}
