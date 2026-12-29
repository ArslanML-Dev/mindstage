import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, once, type LessonOut } from "./api";
import { rememberClass } from "./classes";
import { dropDraft } from "./draft";
import type { Level } from "./levels";
import { openReady, readyFor } from "./ready";
import { addNotes } from "./pdfPages";
import { lightFile } from "./photo";
import type { NotePageData } from "./useNotePage";

export type LessonFrom = { topic: string; notes?: string; file?: File | null; level?: Level; website?: string };

/** Makes a class, has its lesson written from a topic or notes, then opens it on the board. */
export function useMakeLesson() {
  const router = useRouter();
  const [making, setMaking] = useState(""); // the name of the lesson being made
  const [error, setError] = useState("");
  const [page, setPage] = useState<NotePageData | null>(null); // their first page, to teach from while the lesson is written

  async function make({ topic, notes = "", file = null, level = "", website = "" }: LessonFrom) {
    const name = topic.trim() || file?.name.replace(/\.[^.]+$/, "") || "Today's class";
    if (topic.trim().length < 3 && notes.trim().length < 40 && !file) {
      setError("Type a topic, or add your own notes.");
      return;
    }
    setMaking(name);
    setError("");
    const ready = !notes.trim() && !file && !level ? readyFor(topic) : undefined;
    if (ready) {
      try {
        const code = await openReady(ready, topic.trim().slice(0, 120));
        dropDraft("board");
        router.push(`/board/${code}`);
        return;
      } catch { /* not on this device and no internet: the server is asked below, as for any other topic */ }
    }
    const lines = notes.split("\n").map((t) => t.trim()).filter(Boolean).slice(0, 6), shown = (picture: string) => setPage({ n: 1, lines: [], picture });
    setPage(lines.length ? { n: 1, lines: lines.map((t) => ({ k: "p", t: t.slice(0, 160) })), picture: "" } : null);
    try {
      const room = await api<{ code: string; teacher_token: string }>("/api/classrooms", {
        method: "POST", headers: { "Content-Type": "application/json", ...once() }, body: JSON.stringify({ title: name.slice(0, 120), website }), retries: 2,
      });
      rememberClass(room.code, name, room.teacher_token);
      const form = new FormData();
      form.append("topic", topic.trim().slice(0, 120));
      form.append("notes", notes);
      form.append("early", "true"); // open the board on the first ideas; the rest arrive while the class starts
      if (level) form.append("level", level);
      if (file) {
        const light = await lightFile(file);
        if (light.type.startsWith("image/")) shown(URL.createObjectURL(light));
        await addNotes(form, light, shown);
      }
      await api<LessonOut>(`/api/classrooms/${room.code}/lesson`, {
        method: "POST", headers: { "x-teacher-token": room.teacher_token }, body: form, timeoutMs: 180_000,
      });
      dropDraft("board");
      router.push(`/board/${room.code}`);
    } catch (e) {
      setError((e as Error).message);
      setMaking("");
    }
  }
  return { making, error, make, page };
}
