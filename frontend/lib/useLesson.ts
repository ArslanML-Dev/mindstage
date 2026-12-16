"use client";
import { useEffect, useState } from "react";
import { api, type LessonOut } from "./api";

/** Load a class's lesson once (for the self-paced pages: story, revise, handout). */
export function useLesson(code: string) {
  const [data, setData] = useState<LessonOut | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<LessonOut>(`/api/classrooms/${code}/lesson`).then(setData).catch((e: Error) => setError(e.message));
  }, [code]);
  return { data, error };
}
