"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import CopyButton from "@/components/CopyButton";
import QRCode from "@/components/QRCode";
import CueCard from "@/components/CueCard";
import GenerateProgress from "@/components/GenerateProgress";
import InsightsPanel from "@/components/InsightsPanel";
import SceneView from "@/components/SceneView";
import { useAccount } from "@/lib/account";
import { api, ApiError, type LessonOut, type Report } from "@/lib/api";
import { classKey } from "@/lib/classes";
import { SAMPLE_NOTES } from "@/lib/sample";
import { useLive, type LiveMessage } from "@/lib/useLive";

type Stats = Record<string, number[]>; // "scene-question" -> counts per option
type Doubt = { student: string; question: string; answer: string };
const ACCEPT = ".pdf,.docx,.txt,.md,.jpg,.jpeg,.png,.webp";

export default function TeacherConsole({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const account = useAccount();
  const [token, setToken] = useState<string | null | undefined>(undefined); // undefined = still reading storage, "" = opened by the account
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
  const [autopilot, setAutopilot] = useState(false);
  const [pace, setPace] = useState(45); // seconds per scene on autopilot
  const [left, setLeft] = useState(0);

  useEffect(() => {
    const t = classKey(code);
    setToken(t);
    setJoinUrl(`${window.location.origin}/class/${code}`);
    api<{ has_lesson: boolean }>(`/api/classrooms/${code}`)
      .then((info) => (info.has_lesson ? api<LessonOut>(`/api/classrooms/${code}/lesson`).then(setData) : undefined))
      .catch(() => {}).finally(() => setLoading(false));
    if (t !== null) {
      // Restore the class state after a refresh: doubts, live answer counts and "lost" signals.
      api<Report>(`/api/classrooms/${code}/report`, { headers: { "x-teacher-token": t } }).then((r) => {
        setDoubts([...r.doubts].reverse());
        setStats(Object.fromEntries(r.questions.map((q) => [`${q.scene}-${q.question}`, q.counts])));
        setLost(Object.fromEntries(Object.entries(r.lost).map(([k, v]) => [Number(k), v])));
      }).catch((e) => { if (e instanceof ApiError && e.status === 403) setToken(null); });
    }
  }, [code, account?.email]);

  const onMessage = (m: LiveMessage) => {
    if (m.type === "scene") setScene(m.index);
    if (m.type === "presence") setStudents(m.students);
    if (m.type === "stats") setStats((s) => ({ ...s, [`${m.scene}-${m.question}`]: m.counts }));
    if (m.type === "lost") setLost((l) => ({ ...l, [m.scene]: m.count }));
    if (m.type === "doubt") setDoubts((d) => [{ student: m.student, question: m.question, answer: m.answer }, ...d]);
  };
  const { connected, send } = useLive(code, `role=teacher&token=${encodeURIComponent(token ?? "")}`, onMessage, token != null);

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

  // Stage manager: on autopilot, move on every `pace` seconds, but hold the scene while a real share of the
  // room is lost (2+ students and at least a quarter of them).
  const lostNow = lost[scene] ?? 0;
  const holdNow = autopilot && lostNow >= Math.max(2, Math.ceil(students.length * 0.25));
  const gotoRef = useRef(goto);
  useEffect(() => { gotoRef.current = goto; });
  useEffect(() => {
    if (!autopilot || !total) return;
    if (scene >= total - 1) { setAutopilot(false); return; }
    if (holdNow) return;
    setLeft(pace);
    const tick = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    const move = setTimeout(() => gotoRef.current(scene + 1), pace * 1000);
    return () => { clearInterval(tick); clearTimeout(move); };
  }, [autopilot, scene, total, pace, holdNow]);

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
      setDoubts([]);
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
        <p className="font-display text-2xl">{account ? `Class ${code} belongs to someone else.` : `Class ${code} isn't open on this device.`}</p>
        <p className="mt-3 text-mist">{account ? "Only the account that made it can teach it." : "If it's yours, sign in, or open it on the device you made it on."}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {!account && <Link href={`/signin?next=/teach/${code}`} className="press rounded-full bg-spot px-5 py-2.5 font-semibold text-ink">Sign in</Link>}
          <Link href="/teach" className="press rounded-full border border-line px-5 py-2.5">Start a new class</Link>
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
          <p className="text-sm text-mist">Students scan the code, or type the ticket at <b className="text-paper">/join</b></p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {joinUrl && (
              <div className="rounded-xl bg-paper p-1.5">
                <QRCode text={joinUrl} size={112} label={`QR code: scan to join class ${code}`} />
              </div>
            )}
            <div className="ticket px-7 py-3">
              <p className="font-mono text-[10px] tracking-[0.3em] text-curtain">ADMIT ONE CLASS</p>
              <p className="font-mono text-4xl font-medium tracking-[0.25em] sm:text-5xl">{code}</p>
            </div>
            <div className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:flex-col">
              <CopyButton text={code} label="Copy code" />
              {joinUrl && <CopyButton text={joinUrl} label="Copy join link" />}
              {data && (
                <Link href={`/board/${code}`}
                  className="press rounded-full bg-spot px-3 py-1.5 text-center text-xs font-semibold text-ink hover:bg-paper">
                  ▶ Present on smartboard
                </Link>
              )}
              <Link href={`/class/${code}/handout`} target="_blank"
                className="press rounded-full border border-line px-3 py-1.5 text-center text-xs font-semibold text-mist hover:border-spot hover:text-paper">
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
              <li key={`${s}-${i}`} className="pop rounded-full bg-line px-2.5 py-0.5 text-xs text-paper">{s}</li>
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
              className="press rounded-full border border-line px-4 py-2 text-sm text-mist hover:border-spot hover:text-paper">
              ✨ Use sample notes
            </button>
          </div>
          <div className="relative">
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={9} disabled={busy}
              placeholder="Paste your notes here…" aria-label="Your notes"
              className="w-full rounded-lg border border-line bg-ink p-4 outline-none transition-colors focus:border-spot disabled:opacity-60" />
            <span className="absolute bottom-3 right-4 text-xs text-mist tabular-nums">{notes.length.toLocaleString()} chars</span>
          </div>
          <label
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files?.[0]; if (f) setFile(f); }}
            className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed p-6 text-center transition-colors ${dragging ? "border-spot bg-spot/10" : "border-line hover:border-spot/60"}`}>
            <span className="text-2xl" aria-hidden>📄</span>
            <span className="text-sm">{file ? <b className="text-paper">{file.name}</b> : <>Drop a file here or <u>browse</u></>}</span>
            <span className="text-xs text-mist">PDF, Word, text, or a photo of handwritten notes · up to 10 MB</span>
            <input type="file" accept={ACCEPT} className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          {file && <button type="button" onClick={() => setFile(null)} className="text-xs text-mist underline">Remove file</button>}
          {busy ? <GenerateProgress /> : (
            <button disabled={notes.trim().length < 40 && !file}
              className="press rounded-full bg-spot px-6 py-3 font-semibold text-ink hover:bg-paper disabled:opacity-50">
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
                className="press rounded-full border border-line px-5 py-2 hover:border-spot disabled:opacity-40">← Previous</button>
              <div className="flex items-center gap-2">
                {lesson.scenes.map((s, i) => (
                  <button key={i} onClick={() => goto(i)} aria-label={`Scene ${i + 1}: ${s.title}`} title={s.title}
                    className={`h-3 rounded-full transition-all ${i === scene ? "w-8 bg-spot" : "w-3 bg-line hover:bg-mist"}`} />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button onClick={toggleFullscreen} title="Full screen (F)"
                  className="press rounded-full border border-line px-4 py-2 text-sm text-mist hover:border-spot hover:text-paper">⛶ Present</button>
                <button onClick={() => goto(scene + 1)} disabled={scene === total - 1}
                  className="press rounded-full bg-spot px-5 py-2 font-semibold text-ink hover:bg-paper disabled:opacity-40">Next →</button>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-mist">
              <button onClick={() => setAutopilot(!autopilot)} aria-pressed={autopilot}
                className={`press rounded-full border px-3 py-1.5 font-mono ${autopilot ? "border-spot bg-spot/15 text-spot" : "border-line hover:border-spot"}`}>
                {autopilot ? (holdNow ? "⏸ HOLDING · ROOM IS LOST" : `▶ AUTOPILOT · NEXT IN ${left}s`) : "▶ AUTOPILOT"}
              </button>
              <label className="flex items-center gap-1.5">
                every
                <select value={pace} onChange={(e) => setPace(Number(e.target.value))} className="rounded border border-line bg-ink px-1.5 py-1">
                  {[20, 45, 60, 90, 120].map((p) => <option key={p} value={p}>{p}s</option>)}
                </select>
              </label>
              <span>· ← → or space to move, F for full screen. Autopilot waits whenever a quarter of the room taps “I&apos;m lost”.</span>
            </div>
          </div>

          <CueCard code={code} token={token} scene={scene} />

          {lostHere > 0 && (
            <div key={lostHere} className="pop flex items-center gap-3 rounded-xl border border-warn/50 bg-warn/10 px-4 py-3 text-sm">
              <span className="text-xl" aria-hidden>😕</span>
              <span><b>{lostHere}</b> student{lostHere === 1 ? " is" : "s are"} lost on this scene. Try the analogy again, or slow down.</span>
            </div>
          )}

          <section className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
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
                        <span className={`w-36 truncate ${oi === q.answer_index ? "text-spot" : "text-mist"}`}>{"ABCD"[oi]}. {o}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded bg-line">
                          <div className={`h-2 rounded transition-[width] duration-500 ${oi === q.answer_index ? "bg-spot" : "bg-mist"}`}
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
          <p className="text-mist">
            Teaching more than one class? <Link href="/teach/overview" className="text-spot underline underline-offset-4">See weak topics and who needs help across all of them</Link>.
          </p>

          {confirmReplace ? (
            <div className="flex items-center gap-3 text-sm">
              <span className="text-mist">Start a new lesson in this class? Students move to it, and can still revise this one.</span>
              <button onClick={() => setData(null)} className="press rounded-full bg-red-400/90 px-4 py-1.5 font-semibold text-ink">Yes, start a new one</button>
              <button onClick={() => setConfirmReplace(false)} className="text-mist underline">Cancel</button>
            </div>
          ) : (
            <button onClick={() => setConfirmReplace(true)} className="text-sm text-mist underline hover:text-paper">Teach a new lesson in this class</button>
          )}
        </>
      )}
    </div>
  );
}
