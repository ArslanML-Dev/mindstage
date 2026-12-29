"use client";
import { useEffect, useMemo, useState } from "react";
import { api, type Lesson, type LessonOut, type MCQ } from "./api";
import { keepSaid, keptSaid } from "./keep";
import { toast } from "./toast";

/** The languages a lesson can be read in. The same list is in backend/app/languages.py. */
export const LANGS = [["en", "English"], ["hi", "हिंदी"], ["bn", "বাংলা"], ["mr", "मराठी"], ["te", "తెలుగు"], ["ta", "தமிழ்"], ["gu", "ગુજરાતી"], ["ur", "اردو"], ["kn", "ಕನ್ನಡ"], ["or", "ଓଡ଼ିଆ"], ["ml", "മലയാളം"], ["pa", "ਪੰਜਾਬੀ"]] as const;
export type Lang = (typeof LANGS)[number][0];
export const nameOf = (lang: Lang) => LANGS.find(([id]) => id === lang)![1];
export const localeOf = (lang: Lang) => `${lang}-IN`;
/** For the element that holds the words: fonts, screen readers and the direction of Urdu follow from it. */
export const inLang = (lang: Lang) => (lang === "en" ? {} : { lang, dir: lang === "ur" ? "rtl" : "ltr" });

const KEY = "mindstage-lang"; // the 3D library reads the same choice (lib/saved.ts)
/** The language chosen on this device, English if none. */
export function keptLang(): Lang {
  try { return LANGS.find(([id]) => id === localStorage.getItem(KEY))?.[0] ?? "en"; } catch { return "en"; }
}
/** The language someone reads in, remembered on this device. */
export function useLang() {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => { try { const kept = localStorage.getItem(KEY); if (LANGS.some(([id]) => id === kept)) setLang(kept as Lang); } catch { /* storage blocked */ } }, []);
  return [lang, (next: Lang) => { setLang(next); try { localStorage.setItem(KEY, next); } catch { /* storage blocked */ } }] as const;
}

/** A lesson's words in another language. Pictures and right answers stay with the lesson itself. */
export type Said = { lang: Lang; lesson_id: number; engine: string; scenes: { title: string; story: string; analogy: string; mcqs: Omit<MCQ, "answer_index">[] }[]; summary_notes: string[] };

const put = (lesson: Lesson, said: Said): Lesson => ({ ...lesson, summary_notes: said.summary_notes, scenes: lesson.scenes.map((s, i) => {
  const t = said.scenes[i];
  return { ...s, title: t.title, story: t.story, analogy: t.analogy, mcqs: s.mcqs.map((q, j) => ({ question: t.mcqs[j].question, options: t.mcqs[j].options, why: t.mcqs[j].why, answer_index: q.answer_index })) };
}) });

/** The class's lesson in the reader's language. English shows until the translation is here, and stays if it can't be had. */
export function useSaid(code: string, data: LessonOut | null) {
  const [want, setWant] = useLang(), [said, setSaid] = useState<Said | null>(null), [failed, setFailed] = useState("");
  const id = data && !data.writing ? data.lesson_id : null, ready = said && said.lang === want && said.lesson_id === data?.lesson_id && said.scenes.length === data.lesson.scenes.length;
  useEffect(() => {
    if (want === "en" || id === null) return;
    const kept = keptSaid(code, id, want);
    if (kept) { setSaid(kept); return; }
    let on = true;
    setFailed("");
    api<Said>(`/api/classrooms/${code}/said`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang: want }), timeoutMs: 120_000, retries: 2 })
      .then((s) => { keepSaid(code, s); if (on) setSaid(s); })
      .catch((e: Error) => { if (on) { setFailed(want); toast(e.message, { bad: true }); } });
    return () => { on = false; };
  }, [code, id, want]);
  const lesson = useMemo(() => (data && ready ? put(data.lesson, said) : data?.lesson ?? null), [data, ready, said]);
  return { want, setWant, lang: (ready ? want : "en") as Lang, lesson, busy: !!data && want !== "en" && !ready && failed !== want };
}
