"use client";
import { useEffect, useState } from "react";
import { api, ApiError, type LessonOut } from "./api";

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
  return { data, error, missing };
}
