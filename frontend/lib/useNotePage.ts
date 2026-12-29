"use client";
import { useEffect, useState } from "react";
import { api } from "./api";

export type NoteLine = { k: "h" | "li" | "p" | "tr" /* a row of a table, its cells apart by " | " */; t: string };
export type NotePageData = { n: number; lines: NoteLine[]; picture: string };
export type NoteState = { page: NotePageData | null; problem: string };

const kept = new Map<string, NotePageData>(); // pages seen since this tab opened, so turning back is instant
const EMPTY: NoteState = { page: null, problem: "" };

/** The page of the teacher's own notes that `page` ("n3") names. Students may read only pages that were on the board. */
export function useNotePage(code: string, lessonId: number | undefined, page: string, token?: string | null): NoteState {
  const n = page[0] === "n" ? Number(page.slice(1)) : 0, key = `${code}/${lessonId}/${n}`;
  const [got, setGot] = useState<NoteState & { key: string }>({ ...EMPTY, key: "" });
  useEffect(() => {
    if (!n || !lessonId || kept.has(key)) return;
    let off = false;
    api<NotePageData>(`/api/classrooms/${code}/note-pages/${n}`, { headers: token ? { "x-teacher-token": token } : {} })
      .then((p) => { kept.set(key, p); if (!off) setGot({ page: p, problem: "", key }); })
      .catch((e: Error) => { if (!off) setGot({ page: null, problem: e.message, key }); });
    return () => { off = true; };
  }, [code, lessonId, n, key, token]);
  if (!n) return EMPTY;
  const had = kept.get(key);
  return had ? { page: had, problem: "" } : got.key === key ? got : EMPTY;
}
