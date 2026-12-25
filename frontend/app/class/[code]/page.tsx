"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import ExplainBox from "@/components/ExplainBox";
import { Spinner } from "@/components/GenerateProgress";
import SceneView from "@/components/SceneView";
import { useAccount } from "@/lib/account";
import { api, type AskOut, type LessonOut } from "@/lib/api";
import { currentName, setCurrentName, studentKey } from "@/lib/student";
import { useLive, type LiveMessage } from "@/lib/useLive";

type Picked = Record<string, { choice: number; correct?: boolean }>;
type Asked = { question: string; reply: AskOut };

export default function StudentView({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const account = useAccount();
  const [name, setName] = useState<string | null>(null); // null = not read yet, "" = needs a name
  const [draftName, setDraftName] = useState("");
  const [data, setData] = useState<LessonOut | null>(null);
  const [scene, setScene] = useState(0);
  const [picked, setPicked] = useState<Picked>({});
  const [lost, setLost] = useState<Record<number, boolean>>({});
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState<Asked[]>([]);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const firstScene = useRef(true);

  useEffect(() => { if (account !== undefined) setName(account?.name ?? currentName()); }, [account?.name, account === undefined]); // eslint-disable-line react-hooks/exhaustive-deps
  const key = useMemo(() => (name && !account ? studentKey(name) : ""), [name, !account]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadLesson = useCallback(async () => {
    const info = await api<{ has_lesson: boolean }>(`/api/classrooms/${code}`);
    if (!info.has_lesson) throw new Error("no lesson yet");
    setData(await api<LessonOut>(`/api/classrooms/${code}/lesson`, { retries: 1 }));
  }, [code]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const load = () => loadLesson().catch(() => { if (!stopped) timer = setTimeout(load, 5000); });
    load();
    return () => { stopped = true; clearTimeout(timer); };
  }, [loadLesson]);

  const flash = (text: string) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2200);
  };

  const onMessage = (m: LiveMessage) => {
    if (m.type === "scene") {
      if (!firstScene.current && m.index !== scene) flash(`Your teacher moved to scene ${m.index + 1}`);
      firstScene.current = false;
      setScene(m.index);
    }
    if (m.type === "lesson") {
      setPicked({});
      setLost({});
      loadLesson().then(() => flash("Your teacher started a new lesson")).catch(() => {});
    }
    if (m.type === "answer_result")
      // The server keeps only the first answer, so show that one (it may differ after a page reload).
      setPicked((p) => ({ ...p, [`${m.scene}-${m.question}`]: { choice: m.choice, correct: m.correct } }));
  };
  const { connected, send } = useLive(code, `role=student&name=${encodeURIComponent(name ?? "")}&key=${key}`, onMessage, !!name);

  // Weak signal: an answer tapped while the connection was down is sent when it comes back, and only to this lesson.
  useEffect(() => {
    if (!connected) return;
    for (const [id, p] of Object.entries(picked)) {
      const [s, q] = id.split("-").map(Number);
      if (p.correct === undefined) send({ type: "answer", scene: s, question: q, choice: p.choice, lesson_id: data?.lesson_id });
    }
  }, [connected]); // eslint-disable-line react-hooks/exhaustive-deps

  function answer(qi: number, choice: number) {
    const key = `${scene}-${qi}`;
    if (picked[key]) return;
    setPicked((p) => ({ ...p, [key]: { choice } }));
    send({ type: "answer", scene, question: qi, choice, lesson_id: data?.lesson_id });
  }

  function toggleLost() {
    const on = !lost[scene];
    setLost((l) => ({ ...l, [scene]: on }));
    send({ type: "lost", scene, on });
    if (on) flash("Your teacher can see this scene needs another go");
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    setAsking(true);
    setError("");
    try {
      const reply = await api<AskOut>(`/api/classrooms/${code}/ask`, {
        method: "POST", headers: { "Content-Type": "application/json", ...(key && { "x-student-key": key }) },
        body: JSON.stringify({ student: name, question: q }),
      });
      setAsked((a) => [{ question: q, reply }, ...a]);
      setQuestion("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAsking(false);
    }
  }

  if (name === "") {
    return (
      <form onSubmit={(e) => { e.preventDefault(); const n = draftName.trim(); if (!n) return; setCurrentName(n); setName(n); }}
        className="scene-in mx-auto mt-10 max-w-md space-y-4 rounded-2xl border border-line bg-panel p-8">
        <h1 className="font-display text-3xl">Joining class {code}</h1>
        <input value={draftName} onChange={(e) => setDraftName(e.target.value)} placeholder="Your name" maxLength={40} required autoFocus
          aria-label="Your name" className="w-full rounded-lg border border-line bg-ink px-4 py-3 outline-none focus:border-spot" />
        <button className="press w-full rounded-full bg-spot py-3 font-semibold text-ink hover:bg-paper">Join</button>
      </form>
    );
  }

  const lesson = data?.lesson;
  if (!lesson) {
    return (
      <div className="scene-in mt-20 text-center">
        <div className="mx-auto mb-8 flex w-fit gap-2" aria-hidden>
          {[0, 1, 2].map((i) => <span key={i} className="h-3 w-3 animate-bounce rounded-full bg-spot" style={{ animationDelay: `${i * 150}ms` }} />)}
        </div>
        <p className="font-display text-3xl">Waiting for your teacher to start the lesson…</p>
        <p className="mt-3 text-mist">Class {code} · {connected ? "connected, you'll see it the moment it starts" : "connecting"}</p>
      </div>
    );
  }
  const idx = Math.min(scene, lesson.scenes.length - 1);
  const current = lesson.scenes[idx];
  const results = Object.values(picked).filter((p) => p.correct !== undefined);
  const score = results.filter((p) => p.correct).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-mist">
        <p className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${connected ? "live-dot bg-good text-good" : "bg-warn"}`} />
          {lesson.topic} · class {code} · {connected ? "live" : "reconnecting…"}
        </p>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-line px-3 py-1">👋 {name}</span>
          <span key={score} className="pop rounded-full border border-spot/50 bg-spot/10 px-3 py-1 font-semibold text-paper tabular-nums">
            ⭐ {score}/{results.length}
          </span>
        </div>
      </div>

      <SceneView scene={current} index={idx} total={lesson.scenes.length} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href={`/class/${code}/story`} className="press rounded-full border border-line px-4 py-2 text-mist hover:border-spot hover:text-paper">
            ▶ Replay as a story
          </Link>
          <Link href={`/class/${code}/revise`} className="press rounded-full border border-line px-4 py-2 text-mist hover:border-spot hover:text-paper">
            🧠 Revise this lesson
          </Link>
          <Link href={`/class/${code}/handout`} className="press rounded-full border border-line px-4 py-2 text-mist hover:border-spot hover:text-paper">
            🖨 Handout
          </Link>
        </div>
        <button onClick={toggleLost} aria-pressed={!!lost[idx]}
          className={`press rounded-full border px-4 py-2 text-sm ${lost[idx] ? "border-warn bg-warn/15 text-paper" : "border-line text-mist hover:border-warn hover:text-paper"}`}>
          {lost[idx] ? "😕 Marked as lost · tap to undo" : "😕 I'm lost on this scene"}
        </button>
      </div>

      <section className="rounded-2xl border border-line bg-panel p-5">
        <h3 className="font-semibold">Checkpoint</h3>
        {current.mcqs.map((q, qi) => {
          const p = picked[`${idx}-${qi}`];
          return (
            <div key={`${idx}-${qi}`} className="mt-4">
              <p>{q.question}</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {q.options.map((o, oi) => {
                  const chosen = p?.choice === oi;
                  const revealed = p?.correct !== undefined;
                  const tone = !p ? "border-line hover:border-spot hover:bg-spot/5"
                    : !revealed ? (chosen ? "border-spot" : "border-line opacity-60")
                    : oi === q.answer_index ? "border-good bg-good/10"
                    : chosen ? "border-red-400 bg-red-400/10" : "border-line opacity-50";
                  const anim = revealed && chosen ? (p.correct ? "pop" : "shake") : "";
                  return (
                    <button key={oi} onClick={() => answer(qi, oi)} disabled={!!p}
                      className={`press flex items-center gap-3 rounded-lg border px-4 py-2.5 text-left text-sm ${tone} ${anim}`}>
                      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-xs font-bold ${revealed && oi === q.answer_index ? "bg-good text-ink" : "bg-line"}`}>
                        {revealed && oi === q.answer_index ? "✓" : "ABCD"[oi]}
                      </span>
                      {o}
                      {p && !revealed && chosen && <Spinner className="ml-auto" />}
                    </button>
                  );
                })}
              </div>
              {p && p.correct === undefined && !connected && <p className="mt-2 text-sm text-warn" role="status">No connection. Your answer will be sent when it&apos;s back.</p>}
              {p?.correct !== undefined && (
                <p className={`fade-up mt-2 text-sm ${p.correct ? "text-good" : "text-mist"}`}>
                  {p.correct ? "Correct! " : "Not quite. "}{q.why}
                </p>
              )}
            </div>
          );
        })}
      </section>

      {idx === lesson.scenes.length - 1 && results.length > 0 && (
        <section className="fade-up flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-spot/50 bg-spot/10 p-5">
          <p className="text-lg">
            {score === results.length ? "All right so far. Keep it that way with a short plan."
              : `You missed ${results.length - score}. ${results.length - score === 1 ? "It's" : "They're"} already in your revision plan.`}
          </p>
          <Link href="/me" className="press rounded-full bg-spot px-6 py-3 font-semibold text-ink hover:bg-paper">See my plan</Link>
        </section>
      )}

      <ExplainBox code={code} scene={idx} />

      <section className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <form onSubmit={ask} className="rounded-2xl border border-line bg-panel p-5">
          <h3 className="font-semibold">Ask a doubt</h3>
          <p className="text-xs text-mist">Answered only from your teacher&apos;s notes, with sources.</p>
          <div className="mt-3 flex gap-2">
            <input value={question} onChange={(e) => setQuestion(e.target.value)} minLength={3} maxLength={500} required
              placeholder="e.g. Why does the rate stop increasing?" aria-label="Your doubt"
              className="min-w-0 flex-1 rounded-lg border border-line bg-ink px-3 py-2 outline-none transition-colors focus:border-spot" />
            <button disabled={asking || question.trim().length < 3}
              className="press flex min-w-16 items-center justify-center rounded-full bg-spot px-4 font-semibold text-ink hover:bg-paper disabled:opacity-50">
              {asking ? <Spinner className="border-ink border-t-transparent" /> : "Ask"}
            </button>
          </div>
          {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}
          {asking && <div className="mt-4 space-y-2"><div className="shimmer h-3 w-11/12" /><div className="shimmer h-3 w-3/4" /></div>}
          <ul className="mt-4 max-h-96 space-y-4 overflow-y-auto pr-1">
            {asked.map((a, i) => (
              <li key={asked.length - i} className="fade-up space-y-2 rounded-xl border border-line bg-ink/40 p-3 text-sm">
                <p className="font-semibold">Q: {a.question}</p>
                <p className="leading-relaxed">{a.reply.answer}</p>
                <details className="text-mist">
                  <summary className="cursor-pointer select-none hover:text-paper">Sources from the notes ({a.reply.sources.length})</summary>
                  <ol className="mt-2 list-decimal space-y-2 pl-5">
                    {a.reply.sources.map((s) => <li key={s.position}>{s.text}…</li>)}
                  </ol>
                </details>
              </li>
            ))}
          </ul>
        </form>
        <div className="rounded-2xl border border-line bg-panel p-5">
          <h3 className="font-semibold">Your notes for this lesson</h3>
          <ul className="mt-3 space-y-2 text-sm text-[#e6d8c3]">
            {lesson.summary_notes.map((n, i) => (
              <li key={i} className="fade-up flex gap-2" style={{ "--i": i } as React.CSSProperties}><span className="text-spot">▸</span>{n}</li>
            ))}
          </ul>
        </div>
      </section>

      {toast && (
        <div role="status" className="fade-up fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-full border border-spot/50 bg-panel px-5 py-2.5 text-sm shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}
