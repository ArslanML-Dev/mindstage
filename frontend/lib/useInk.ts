"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";
import { newId, type Stroke } from "./ink";
import type { LiveMessage } from "./useLive";

type Change = { page: string; add: Stroke[]; remove: string[]; gone?: Stroke[] }; // gone: what was removed, to undo it
const NONE: Stroke[] = [];
const apply = (had: Stroke[], c: { add: Stroke[]; remove: string[] }) => {
  const kept = had.filter((s) => !c.remove.includes(s.id));
  return [...kept, ...c.add.filter((s) => !kept.some((k) => k.id === s.id))];
};

/**
 * The lesson's whiteboard pages, live. With a teacher's key it can draw: a mark shows at once, then is sent in order,
 * and is kept and sent again if the connection drops. Without one it only follows.
 */
export function useInk(code: string, lessonId: number | undefined, connected: boolean, token?: string | null) {
  const [pages, setPages] = useState<Record<string, Stroke[]>>({});
  const [page, setPage] = useState(""); // the blank page ("w1") or page of notes ("n1") on show, "" for the lesson
  const [problem, setProblem] = useState("");
  const [past, setPast] = useState<Change[]>([]), [future, setFuture] = useState<Change[]>([]);
  const me = useRef(""), queue = useRef<Change[]>([]), sending = useRef(false), lesson = useRef(lessonId), key = useRef(token), before = useRef(lessonId);
  lesson.current = lessonId; key.current = token;

  const early = useRef(false);
  const load = useCallback(async () => {
    const out = await api<{ lesson_id: number; page: string; pages: Record<string, Stroke[]> }>(`/api/classrooms/${code}/ink`).catch(() => null);
    if (!out || out.lesson_id !== lesson.current) return;
    if (!early.current) setPage(out.page); // a page opened before the class was on the server stays open
    early.current = false;
    setPages(queue.current.reduce((all, c) => ({ ...all, [c.page]: apply(all[c.page] ?? NONE, c) }), out.pages));
  }, [code]);

  useEffect(() => { me.current ||= newId(); }, []);
  useEffect(() => {
    const was = before.current;
    before.current = lessonId;
    if (was === 0 && lessonId) { early.current = true; return; } // the same lesson, now on the server: what was drawn stays, and is sent
    setPages({}); setPage(""); setPast([]); setFuture([]); queue.current = [];
  }, [lessonId]);
  useEffect(() => { if (lessonId && connected) void load(); }, [lessonId, connected, load]);

  const flush = useCallback(async () => {
    if (sending.current || !lesson.current || key.current === null) return; // no class to send to yet: the marks wait
    sending.current = true;
    while (queue.current.length) {
      const first = queue.current[0].page, n = queue.current.findIndex((c) => c.page !== first), batch = queue.current.slice(0, n < 0 ? undefined : n);
      let add: Stroke[] = [];
      const remove: string[] = [];
      for (const c of batch) { add = apply(add, c); remove.push(...c.remove); }
      try {
        await api(`/api/classrooms/${code}/ink`, {
          method: "POST", headers: { "Content-Type": "application/json", "x-teacher-token": key.current ?? "" },
          body: JSON.stringify({ lesson_id: lesson.current, page: first, add: add.slice(-800), remove: remove.slice(-800), by: me.current }),
        });
        queue.current.splice(0, batch.length);
        setProblem("");
      } catch (e) {
        if (e instanceof ApiError && e.status < 500 && e.status !== 429) { // refused: show what the class really has
          queue.current = [];
          setProblem(e.message);
          void load();
        } else {
          setProblem("No connection. Your drawing will be sent when it's back.");
          await new Promise((r) => setTimeout(r, 2500));
        }
      }
    }
    sending.current = false;
  }, [code, load]);
  useEffect(() => { if (lessonId && token !== null) void flush(); }, [lessonId, token, flush]);

  const put = useCallback((c: Change) => {
    setPages((all) => ({ ...all, [c.page]: apply(all[c.page] ?? NONE, c) }));
    queue.current.push(c);
    void flush();
  }, [flush]);

  const change = (on: string, add: Stroke[], remove: Stroke[]) => {
    if (!add.length && !remove.length) return;
    put({ page: on, add, remove: remove.map((s) => s.id) });
    setPast((p) => [...p.slice(-80), { page: on, add, remove: remove.map((s) => s.id), gone: remove }]);
    setFuture([]);
  };
  /** Take the last change on this page back, or do it again. */
  const step = (on: string, back: boolean) => {
    const from = back ? past : future, i = from.map((c) => c.page).lastIndexOf(on);
    if (i < 0) return;
    const c = from[i];
    put(back ? { page: on, add: c.gone ?? NONE, remove: c.add.map((s) => s.id) } : { page: on, add: c.add, remove: c.remove });
    (back ? setPast : setFuture)(from.filter((_, k) => k !== i));
    (back ? setFuture : setPast)((l) => [...l, c]);
  };

  const onMessage = (m: LiveMessage) => {
    if (m.type === "ink" && m.lesson_id === lesson.current && m.by !== me.current) setPages((all) => ({ ...all, [m.page]: apply(all[m.page] ?? NONE, m) }));
    if (m.type === "page") setPage(m.page);
    if (m.type === "scene") setPage("");
  };

  return { pages, page, setPage, problem, change, onMessage, undo: (on: string) => step(on, true), redo: (on: string) => step(on, false),
    canUndo: (on: string) => past.some((c) => c.page === on), canRedo: (on: string) => future.some((c) => c.page === on), at: (on: string) => pages[on] ?? NONE };
}
export type InkState = ReturnType<typeof useInk>;
export const pageName = (page: string) => (page[0] === "n" ? `Notes ${page.slice(1)}` : page[0] === "w" ? `Page ${page.slice(1)}` : `Idea ${Number(page.slice(1)) + 1}`);
