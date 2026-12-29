"use client";
import { useEffect, useState } from "react";
import { api, ApiError, type LessonOut } from "./api";
import { bringOnline } from "./ready";
import { dropLesson, keepLesson, keptLesson } from "./keep";

/** While later ideas are still being written, look again every few seconds until the lesson is whole. */
export function useRest(code: string, data: LessonOut | null, setData: (d: LessonOut) => void, seconds = 4) {
  const writing = !!data?.writing, id = data?.lesson_id;
  useEffect(() => {
    if (!writing) return;
    let on = true;
    const timer = setInterval(() => {
      api<LessonOut>(`/api/classrooms/${code}/lesson`, { retries: 1 }).then((d) => { if (on) setData(d); }).catch(() => { /* the next look may work */ });
    }, seconds * 1000);
    return () => { on = false; clearInterval(timer); };
  }, [code, writing, id, seconds, setData]);
}

/** Load a class's lesson once (for the board, story, revise and handout). A copy kept on this device shows at once, and is all there is without internet. */
export function useLesson(code: string) {
  const [data, setData] = useState<LessonOut | null>(null);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(false); // no such class or no lesson yet, as opposed to a failed load
  useEffect(() => {
    const kept = keptLesson(code);
    if (kept) setData(kept);
    if (kept && !kept.lesson_id) { // opened from the device a moment ago: its class is still being made
      let on = true;
      void bringOnline(code, () => !on).then((d) => {
        if (!on) return;
        if (!d) { void api<LessonOut>(`/api/classrooms/${code}/lesson`).then((now) => on && setData(now)).catch((e: Error) => { if (on) setError(e.message); }); return; }
        if (d.code !== code) { keepLesson(d.code, d); dropLesson(code); window.location.replace(window.location.pathname.replace(code, d.code)); return; } // someone else has that code
        setData(d);
      });
      return () => { on = false; };
    }
    api<LessonOut>(`/api/classrooms/${code}/lesson`).then((d) => { if (d.lesson_id !== kept?.lesson_id) setData(d); else keepLesson(code, d); }).catch((e: Error) => {
      const gone = e instanceof ApiError && e.status === 404;
      if (gone) { dropLesson(code); setData(null); } else if (kept) return;
      setMissing(gone);
      setError(e.message);
    });
  }, [code]);
  useEffect(() => { if (data) keepLesson(code, data); }, [code, data]);
  useRest(code, data, setData);
  return { data, error, missing };
}
