"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import type { Stroke } from "./ink";
import type { LiveMessage } from "./useLive";

export type Task = { id: number; scene: number; prompt: string; open: boolean; shown: Stroke[] | null };
export type Sketch = { id: number; student: string; strokes: Stroke[] };

/** The class's drawing task. A teacher gets every sketch as it grows; a student gets back only their own. */
export function useDrawTask(code: string, lessonId: number | undefined, connected: boolean, headers: Record<string, string>, student = "") {
  const [task, setTask] = useState<Task | null>(null);
  const [sketches, setSketches] = useState<Sketch[]>([]);
  const who = JSON.stringify(headers);

  const load = useCallback(async () => {
    const out = await api<(Task & { sketches: Sketch[] }) | null>(`/api/classrooms/${code}/draw-task?student=${encodeURIComponent(student)}`, { headers: JSON.parse(who) }).catch(() => undefined);
    if (out === undefined) return;
    setTask(out);
    setSketches(out?.sketches ?? []);
  }, [code, student, who]);
  useEffect(() => { setTask(null); setSketches([]); }, [lessonId]);
  useEffect(() => { if (lessonId && connected) void load(); }, [lessonId, connected, load]);

  const onMessage = (m: LiveMessage) => {
    if (m.type === "task") { if (m.task.id !== task?.id) setSketches([]); setTask(m.task); }
    if (m.type === "sketch") setSketches((all) => (all.some((s) => s.id === m.sketch.id) ? all.map((s) => (s.id === m.sketch.id ? m.sketch : s)) : [...all, m.sketch]));
  };
  const post = <T,>(path: string, body: object) => api<T>(`/api/classrooms/${code}/draw-task${path}`, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
  return { task, sketches, onMessage,
    start: async (prompt: string, scene: number) => { const t = await post<Task>("", { prompt, scene }); setSketches([]); setTask(t); },
    update: async (body: { open?: boolean; show?: number }) => setTask(await post<Task>(`/${task!.id}`, body)),
    save: (strokes: Stroke[]) => post(`/${task!.id}/sketch`, { student, strokes }) };
}
export type DrawTaskState = ReturnType<typeof useDrawTask>;
