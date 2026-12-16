"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import CopyButton from "@/components/CopyButton";
import GenerateProgress from "@/components/GenerateProgress";
import InsightsPanel from "@/components/InsightsPanel";
import SceneView from "@/components/SceneView";
import { api, tokenKey, type LessonOut, type Report } from "@/lib/api";
import { SAMPLE_NOTES } from "@/lib/sample";
import { useLive, type LiveMessage } from "@/lib/useLive";

type Stats = Record<string, number[]>; // "scene-question" -> counts per option
type Doubt = { student: string; question: string; answer: string };
const ACCEPT = ".pdf,.docx,.txt,.md,.jpg,.jpeg,.png,.webp";

export default function TeacherConsole({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [token, setToken] = useState<string | null | undefined>(undefined); // undefined = still reading storage
  const [data, setData] = useState<LessonOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [scene, setScene] = useState(0);
  const [students, setStudents] = useState<string[]>([]);
  const [stats, setStats] = useState<Stats>({});
  const [lost, setLost] = useState<Record<number, number>>({});
  const [doubts, setDoubts] = useState<Doubt[]>([]);
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const [joinUrl, setJoinUrl] = useState("");

  useEffect(() => {
    const t = localStorage.getItem(tokenKey(code));
    setToken(t);
    setJoinUrl(`${window.location.origin}/join?code=${code}`);
    api<{ has_lesson: boolean }>(`/api/classrooms/${code}`)
      .then((info) => (info.has_lesson ? api<LessonOut>(`/api/classrooms/${code}/lesson`).then(setData) : undefined))
      .catch(() => {}).finally(() => setLoading(false));
    if (t) {
      // Restore the class state after a refresh: doubts, live answer counts and "lost" signals.
      api<Report>(`/api/classrooms/${code}/report`, { headers: { "x-teacher-token": t } }).then((r) => {
        setDoubts([...r.doubts].reverse());
        setStats(Object.fromEntries(r.questions.map((q) => [`${q.scene}-${q.question}`, q.counts])));
        setLost(Object.fromEntries(Object.entries(r.lost).map(([k, v]) => [Number(k), v])));
      }).catch(() => {});
    }
  }, [code]);

  const onMessage = (m: LiveMessage) => {
    if (m.type === "scene") setScene(m.index);
    if (m.type === "presence") setStudents(m.students);
    if (m.type === "stats") setStats((s) => ({ ...s, [`${m.scene}-${m.question}`]: m.counts }));
    if (m.type === "lost") setLost((l) => ({ ...l, [m.scene]: m.count }));
    if (m.type === "doubt") setDoubts((d) => [{ student: m.student, question: m.question, answer: m.answer }, ...d]);
  };
  const { connected, send } = useLive(code, `role=teacher&token=${encodeURIComponent(token ?? "")}`, onMessage, !!token);

  const lesson = data?.lesson;
  const total = lesson?.scenes.length ?? 0;
  const goto = useCallback((i: number) => {
    if (!total) return;
    const next = Math.max(0, Math.min(total - 1, i));
    setScene(next); // move the teacher's screen at once; the server echo confirms it
    send({ type: "goto", index: next });
  }, [send, total]);

  // Presenter shortcuts: ← → / space to move, F for full screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (!lesson || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return;
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); goto(scene + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); goto(scene - 1); }
      if (e.key.toLowerCase() === "f") toggleFullscreen();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lesson, scene, goto]);

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else stage.current?.requestFullscreen().catch(() => {});
  }

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData();
    form.append("notes", notes);
    if (file) form.append("file", file);
    try {
      setData(await api<LessonOut>(`/api/classrooms/${code}/lesson`, {
        method: "POST", headers: { "x-teacher-token": token ?? "" }, body: form, timeoutMs: 180_000,
      }));
      setScene(0);
      setStats({});
      setLost({});
      setConfirmReplace(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (token === undefined || loading) {
    return <div className="space-y-4"><div className="shimmer h-16 w-64" /><div className="shimmer h-72" /></div>;
  }
  if (token === null) {
    return (
      <div className="scene-in mx-auto mt-16 max-w-lg text-center">
        <p className="font-display text-2xl">This browser didn&apos;t create class {code}.</p>
        <p className="mt-3 text-mist">Open it from the device you started it on, or start a new class.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/teach" className="press rounded-full bg-sky px-5 py-2.5 font-semibold text-ink">Start a new class</Link>
          <Link href={`/join?code=${code}`} className="press rounded-full border border-line px-5 py-2.5">Join as a student</Link>
        </div>
      </div>
    );
  }

  const lostHere = lost[scene] ?? 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-sm text-mist">Students join at <b className="text-white">/join</b> with code</p>
          <div className="flex items-center gap-3">
            <p className="font-display text-5xl tracking-[0.3em] text-sky">{code}</p>
            <div className="flex flex-col gap-1.5">
              <CopyButton text={code} label="Copy code" />
              {joinUrl && <CopyButton text={joinUrl} label="Copy join link" />}
              <Link href={`/class/${code}/handout`} target="_blank"
                className="press rounded-full border border-line px-3 py-1.5 text-center text-xs font-semibold text-mist hover:border-sky hover:text-white">
                🖨 Handout
              </Link>
            </div>
          </div>
        </div>
        <div className="space-y-2 text-right text-sm text-mist">
          <p className="flex items-center justify-end gap-2">
            <span className={`h-2 w-2 rounded-full ${connected ? "live-dot bg-good text-good" : "bg-warn"}`} />
            {connected ? "Live" : "Connecting…"} · {students.length} student{students.length === 1 ? "" : "s"}
            {data && <span className="rounded-full border border-line px-2 py-0.5 text-xs">AI: {data.engine}</span>}
          </p>
          <ul className="flex max-w-md flex-wrap justify-end gap-1.5">
            {students.slice(0, 18).map((s, i) => (
              <li key={`${s}-${i}`} className="pop rounded-full bg-line px-2.5 py-0.5 text-xs text-white">{s}</li>
            ))}
            {students.length > 18 && <li className="text-xs">+{students.length - 18} more</li>}
          </ul>
        </div>
      </div>

      {!lesson ? (
        <form onSubmit={generate} className="scene-in space-y-4 rounded-2xl border border-line bg-panel p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-display text-3xl">Turn your notes into a lesson</h1>
            <button type="button" onClick={() => setNotes(SAMPLE_NOTES)} disabled={busy}
              className="press rounded-full border border-line px-4 py-2 text-sm text-mist hover:border-sky hover:text-white">
              ✨ Use sample notes
            </button>
          </div>
          <div className="relative">
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={9} disabled={busy}
              placeholder="Paste your notes here…" aria-label="Your notes"
              className="w-full rounded-lg border border-line bg-ink p-4 outline-none transition-colors focus:border-sky disabled:opacity-60" />
            <span className="absolute bottom-3 right-4 text-xs text-mist tabular-nums">{notes.length.toLocaleString()} chars</span>
          </div>
          <label
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files?.[0]; if (f) setFile(f); }}
            className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed p-6 text-center transition-colors ${dragging ? "border-sky bg-sky/10" : "border-line hover:border-sky/60"}`}>
            <span className="text-2xl" aria-hidden>📄</span>
            <span className="text-sm">{file ? <b className="text-white">{file.name}</b> : <>Drop a file here or <u>browse</u></>}</span>
            <span className="text-xs text-mist">PDF, Word, text, or a photo of handwritten notes · up to 10 MB</span>
            <input type="file" accept={ACCEPT} className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          {file && <button type="button" onClick={() => setFile(null)} className="text-xs text-mist underline">Remove file</button>}
          {busy ? <GenerateProgress /> : (
            <button disabled={notes.trim().length < 40 && !file}
              className="press rounded-full bg-sky px-6 py-3 font-semibold text-ink hover:bg-white disabled:opacity-50">
              Generate lesson
            </button>
          )}
          {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
        </form>
      ) : (
        <>
          <div ref={stage} className="space-y-6 bg-ink [&:fullscreen]:overflow-y-auto [&:fullscreen]:p-10">
            <SceneView scene={lesson.scenes[scene]} index={scene} total={total} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button onClick={() => goto(scene - 1)} disabled={scene === 0}
                className="press rounded-full border border-line px-5 py-2 hover:border-sky disabled:opacity-40">← Previous</button>
              <div className="flex items-center gap-2">
                {lesson.scenes.map((s, i) => (
                  <button key={i} onClick={() => goto(i)} aria-label={`Scene ${i + 1}: ${s.title}`} title={s.title}
                    className={`h-3 rounded-full transition-all ${i === scene ? "w-8 bg-sky" : "w-3 bg-line hover:bg-mist"}`} />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button onClick={toggleFullscreen} title="Full screen (F)"
                  className="press rounded-full border border-line px-4 py-2 text-sm text-mist hover:border-sky hover:text-white">⛶ Present</button>
                <button onClick={() => goto(scene + 1)} disabled={scene === total - 1}
                  className="press rounded-full bg-sky px-5 py-2 font-semibold text-ink hover:bg-white disabled:opacity-40">Next →</button>
              </div>
            </div>
            <p className="text-center text-xs text-mist">Tip: use ← → or space to move scenes, F for full screen. Students follow instantly.</p>
          </div>

          {lostHere > 0 && (
            <div key={lostHere} className="pop flex items-center gap-3 rounded-xl border border-warn/50 bg-warn/10 px-4 py-3 text-sm">
              <span className="text-xl" aria-hidden>😕</span>
              <span><b>{lostHere}</b> student{lostHere === 1 ? " is" : "s are"} lost on this scene. Try the analogy again, or slow down.</span>
            </div>
          )}

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-line bg-panel p-5">
              <h3 className="font-semibold">Live checkpoint answers</h3>
              {lesson.scenes[scene].mcqs.map((q, qi) => {
                const counts = stats[`${scene}-${qi}`] ?? [0, 0, 0, 0];
                const sum = counts.reduce((a, b) => a + b, 0);
                const pct = sum ? Math.round((counts[q.answer_index] / sum) * 100) : null;
                return (
                  <div key={qi} className="mt-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm">{q.question}</p>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs tabular-nums ${pct === null ? "bg-line text-mist" : pct >= 70 ? "bg-good/15 text-good" : "bg-warn/15 text-warn"}`}>
                        {pct === null ? "no answers" : `${pct}% right · ${sum}`}
                      </span>
                    </div>
                    {q.options.map((o, oi) => (
                      <div key={oi} className="mt-1.5 flex items-center gap-2 text-xs">
                        <span className={`w-36 truncate ${oi === q.answer_index ? "text-sky" : "text-mist"}`}>{"ABCD"[oi]}. {o}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded bg-line">
                          <div className={`h-2 rounded transition-[width] duration-500 ${oi === q.answer_index ? "bg-sky" : "bg-mist"}`}
                            style={{ width: `${sum ? (counts[oi] / sum) * 100 : 0}%` }} />
                        </div>
                        <span className="w-5 text-right tabular-nums">{counts[oi]}</span>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
            <div className="rounded-2xl border border-line bg-panel p-5">
              <h3 className="font-semibold">Student doubts <span className="font-normal text-mist">· answered from your notes</span></h3>
              {doubts.length === 0 && <p className="mt-3 text-sm text-mist">No doubts yet. They appear here the moment a student asks.</p>}
              <ul className="mt-3 max-h-80 space-y-3 overflow-y-auto pr-1">
                {doubts.map((d, i) => (
                  <li key={`${doubts.length - i}`} className="fade-up rounded-xl border border-line bg-ink/40 p-3 text-sm">
                    <p><b>{d.student}:</b> {d.question}</p>
                    <p className="mt-1 text-mist">{d.answer}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <InsightsPanel code={code} token={token} />

          {confirmReplace ? (
            <div className="flex items-center gap-3 text-sm">
              <span className="text-mist">Replace this lesson? Students will be moved to the new one.</span>
              <button onClick={() => setData(null)} className="press rounded-full bg-red-400/90 px-4 py-1.5 font-semibold text-ink">Yes, replace</button>
              <button onClick={() => setConfirmReplace(false)} className="text-mist underline">Cancel</button>
            </div>
          ) : (
            <button onClick={() => setConfirmReplace(true)} className="text-sm text-mist underline hover:text-white">Replace with new notes</button>
          )}
        </>
      )}
    </div>
  );
}
