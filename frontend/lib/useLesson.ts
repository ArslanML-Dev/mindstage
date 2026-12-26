"use client";
import { useEffect, useState } from "react";
import { api, ApiError, type LessonOut } from "./api";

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

/** Load a class's lesson once (for the self-paced pages: story, revise, handout). */
export function useLesson(code: string) {
  const [data, setData] = useState<LessonOut | null>(null);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(false); // no such class or no lesson yet, as opposed to a failed load
  useEffect(() => {
    api<LessonOut>(`/api/classrooms/${code}/lesson`).then(setData).catch((e: Error) => {
      setMissing(e instanceof ApiError && e.status === 404);
      setError(e.message);
    });
  }, [code]);
  useRest(code, data, setData);
  return { data, error, missing };
}
