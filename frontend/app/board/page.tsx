"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import GenerateProgress from "@/components/GenerateProgress";
import { api, type LessonOut } from "@/lib/api";
import { rememberClass, savedClasses, type SavedClass } from "@/lib/classes";

const TOPICS = ["Photosynthesis", "Newton's laws of motion", "Database normalisation", "The French Revolution",
  "How a CPU executes an instruction", "Supply and demand"];

/**
 * Smartboard mode, step one: the teacher names a topic (or pastes notes, or uploads a file) and the board
 * builds the lesson. No codes, no student phones: the class just watches the board.
 */
export default function NewBoard() {
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [mine, setMine] = useState<SavedClass[]>([]);

  useEffect(() => {
    setMine(savedClasses().slice(0, 6));
    setTopic((new URLSearchParams(window.location.search).get("topic") ?? "").slice(0, 120)); // from the class report
  }, []);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    const name = topic.trim() || file?.name.replace(/\.[^.]+$/, "") || "Today's class";
    if (topic.trim().length < 3 && notes.trim().length < 40 && !file) {
      setError("Name a topic, or open “Use my own notes” and paste or upload them.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const room = await api<{ code: string; teacher_token: string }>("/api/classrooms", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: name.slice(0, 120), website }), retries: 2,
      });
      rememberClass(room.code, name, room.teacher_token);
      const form = new FormData();
      form.append("topic", topic.trim().slice(0, 120));
      form.append("notes", notes);
      if (file) form.append("file", file);
      await api<LessonOut>(`/api/classrooms/${room.code}/lesson`, {
        method: "POST", headers: { "x-teacher-token": room.teacher_token }, body: form, timeoutMs: 180_000,
      });
      router.push(`/board/${room.code}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl py-8">
      <p className="eyebrow text-center text-spot">Smartboard mode</p>
      <h1 className="gilded mt-3 text-center font-display text-5xl leading-[1.05] sm:text-7xl">
        What are you<br /><em>teaching today?</em>
      </h1>
      <p className="mx-auto mt-5 max-w-xl text-center text-lg text-mist">
        Name a topic and MindStage writes the notes, draws the ideas and stages them on your classroom board.
        Students just watch. No phones, no codes.
      </p>

      <form onSubmit={start} className="scene-in mt-10 space-y-5">
        <div className="spot-ring rounded-3xl p-[1px]">
          <div className="flex flex-col gap-3 rounded-3xl bg-panel p-3 sm:flex-row">
            <input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={120} autoFocus
              placeholder="e.g. The water cycle" aria-label="Topic"
              className="min-w-0 flex-1 rounded-2xl bg-transparent px-4 py-3 font-display text-2xl outline-none placeholder:text-mist/50" />
            <button disabled={busy}
              className="press rounded-2xl bg-spot px-7 py-3 font-semibold text-ink hover:bg-paper disabled:opacity-60">
              Raise the curtain
            </button>
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {TOPICS.map((t) => (
            <button type="button" key={t} onClick={() => setTopic(t)}
              className="press rounded-full border border-line px-3 py-1 text-sm text-mist hover:border-spot hover:text-paper">{t}</button>
          ))}
        </div>

        <div className="text-center">
          <button type="button" onClick={() => setMore(!more)} aria-expanded={more}
            className="text-sm text-mist underline decoration-line underline-offset-4 hover:text-paper">
            {more ? "Hide my notes" : "Use my own notes instead (paste, PDF, DOCX or a photo)"}
          </button>
        </div>
        {more && (
          <div className="fade-up space-y-3 rounded-2xl border border-line bg-panel/70 p-5">
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={7}
              placeholder="Paste your notes. The board will teach only what is in them." aria-label="Your notes"
              className="w-full rounded-xl border border-line bg-ink px-4 py-3 outline-none focus:border-spot" />
            <input type="file" accept=".pdf,.docx,.txt,.md,image/*" aria-label="Upload notes"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-mist file:mr-3 file:rounded-full file:border-0 file:bg-line file:px-4 file:py-2 file:text-paper" />
          </div>
        )}
        <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
        {busy && <GenerateProgress />}
        {error && <p className="text-center text-sm text-red-400" role="alert">{error}</p>}
      </form>

      {mine.length > 0 && !busy && (
        <section className="mt-14">
          <p className="eyebrow text-center">Back on stage</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {mine.map((c) => (
              <li key={c.code}>
                <Link href={`/board/${c.code}`}
                  className="card-hover block rounded-xl border border-line bg-panel/60 px-4 py-3 hover:border-spot">
                  <span className="block truncate font-semibold">{c.title}</span>
                  <span className="text-xs text-mist">{c.createdAt ? new Date(c.createdAt).toLocaleDateString() : "Earlier"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-12 text-center text-sm text-mist">
        Teaching online, with students on their own devices? <Link href="/teach" className="text-spot hover:underline">Run a live class</Link>.
      </p>
    </div>
  );
}
