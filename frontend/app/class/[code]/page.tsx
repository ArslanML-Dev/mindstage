"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import AtWork from "@/components/AtWork";
import Icon from "@/components/Icon";
import ExplainBox from "@/components/ExplainBox";
import LanguagePicker from "@/components/LanguagePicker";
import MicButton from "@/components/MicButton";
import ReadAloud from "@/components/ReadAloud";
import Spinner from "@/components/Spinner";
import GrainView from "@/components/GrainView";
import { Options } from "@/components/QuizCard";
import { DrawTaskCard } from "@/components/ClassDraws";
import MemoryDraw from "@/components/MemoryDraw";
import NotePage from "@/components/NotePage";
import Sheet from "@/components/Sheet";
import { Stage } from "@/components/Whiteboard";
import { useAccount } from "@/lib/account";
import { api, type AskOut, type LessonOut } from "@/lib/api";
import { FIGURES } from "@/lib/figures";
import { keepLesson, keptLesson } from "@/lib/keep";
import { inLang, localeOf, useSaid, type Lang } from "@/lib/language";
import { useListen } from "@/lib/listen";
import { modelFor } from "@/lib/models";
import { currentName, setCurrentName, studentKey } from "@/lib/student";
import { useDrawTask } from "@/lib/useDrawTask";
import { pageName, useInk } from "@/lib/useInk";
import { useRest } from "@/lib/useLesson";
import { loadWall, useSolidSoon } from "@/lib/useSolidSoon";
import { useNotePage } from "@/lib/useNotePage";
import { useLive, type LiveMessage } from "@/lib/useLive";

const ModelWall = dynamic(loadWall); // the 3D viewer loads when someone opens it

type Picked = Record<string, { choice: number; correct?: boolean }>;
const NO_KEY = {};
type Asked = { question: string; reply: AskOut; lang: Lang };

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
  const mic = useListen(setQuestion);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(""), [solid, setSolid] = useState(false), closeSolid = useCallback(() => setSolid(false), []);
  const [work, setWork] = useState(false), closeWork = useCallback(() => setWork(false), []);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const firstScene = useRef(true);
  const [opened, setOpened] = useState(""); // a saved whiteboard page the student is looking at
  const live = useRef<{ board: ReturnType<typeof useInk>; draws: ReturnType<typeof useDrawTask> }>(null!);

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
    if (!navigator.onLine) setData(keptLesson(code));
    const load = () => loadLesson().catch(() => { if (stopped) return; setData((d) => d ?? keptLesson(code)); timer = setTimeout(load, 5000); });
    load();
    return () => { stopped = true; clearTimeout(timer); };
  }, [loadLesson, code]);
  useEffect(() => { if (data) keepLesson(code, data); }, [code, data]);
  const { want, setWant, lang, lesson: shown, busy: translating } = useSaid(code, data), words = inLang(lang);
  useSolidSoon(data?.lesson);

  useRest(code, data, setData, 15); // normally the live message brings the rest sooner

  const flash = (text: string) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2200);
  };

  const onMessage = (m: LiveMessage) => {
    live.current.board.onMessage(m);
    live.current.draws.onMessage(m);
    if (m.type === "task" && m.task.open && m.task.id !== live.current.draws.task?.id) { flash("Your teacher wants you to draw"); window.scrollTo({ top: 0, behavior: "smooth" }); }
    if (m.type === "scene") {
      if (!firstScene.current && m.index !== scene) flash(`Your teacher moved on`);
      firstScene.current = false;
      setScene(m.index);
    }
    if (m.type === "lesson_ready") loadLesson().catch(() => {});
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
  const board = useInk(code, data?.lesson_id, connected), draws = useDrawTask(code, data?.lesson_id, connected, key ? { "x-student-key": key } : NO_KEY, name ?? "");
  const note = useNotePage(code, data?.lesson_id, board.page), openedNote = useNotePage(code, data?.lesson_id, opened);
  live.current = { board, draws };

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
    if (on) flash("Your teacher can see this needs another go");
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    setAsking(true);
    setError("");
    try {
      const reply = await api<AskOut>(`/api/classrooms/${code}/ask`, {
        method: "POST", headers: { "Content-Type": "application/json", ...(key && { "x-student-key": key }) },
        body: JSON.stringify({ student: name, question: q, lang: want }),
      });
      setAsked((a) => [{ question: q, reply, lang: want }, ...a]);
      setQuestion("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAsking(false);
    }
  }

  if (name === "") {
    return (
      <form onSubmit={(e) => { e.preventDefault(); const n = draftName.trim(); if (!n) return; setCurrentName(n); setName(n); }} className="mx-auto max-w-md space-y-4 py-14">
        <h1>What&apos;s your name?</h1>
        <p className="lead">You&apos;re joining class {code}. Your teacher sees it next to your answers.</p>
        <input value={draftName} onChange={(e) => setDraftName(e.target.value)} placeholder="Your name" maxLength={40} required autoFocus aria-label="Your name" className="field !text-[1.2rem]" />
        <button className="btn w-full">Join</button>
      </form>
    );
  }

  const lesson = data?.lesson;
  if (!lesson || !shown) {
    return (
      <div className="grid justify-items-center py-8 text-center">
        <GrainView figure={FIGURES.sphere} clarity={0.12} live count={4500} className="aspect-square w-[min(340px,76vw)]" />
        <h1 className="mt-4 !text-[clamp(1.8rem,3.4vw,2.8rem)]">Waiting for your teacher to start</h1>
        <p className="lead mt-3">{connected ? "The lesson opens here by itself." : "Connecting to the class."}</p>
      </div>
    );
  }
  const idx = Math.min(scene, lesson.scenes.length - 1);
  const current = lesson.scenes[idx], said = shown.scenes[idx];
  const drawnOn = Object.keys(board.pages).filter((p) => board.at(p).length).sort();
  const results = Object.values(picked).filter((p) => p.correct !== undefined);
  const score = results.filter((p) => p.correct).length;

  return (
    <div className="pb-8">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 py-2 text-[15px] text-soft">
        <p className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${connected ? "bg-good" : "bg-[var(--g-haldi)]"}`} aria-hidden />{connected ? "Live" : "Reconnecting"}, {lesson.topic}</p>
        <span className="flex items-center gap-2"><LanguagePicker value={want} onChange={setWant} busy={translating} /></span>
        <p>{name}{results.length > 0 && <>, <b className="text-ink tabular-nums">{score} of {results.length}</b> right</>}</p>
      </div>

      {solid && modelFor(current.title, lesson.topic) && <ModelWall model={modelFor(current.title, lesson.topic)!} onClose={closeSolid} />}
      <DrawTaskCard draws={draws} code={code} scene={draws.task ? lesson.scenes[draws.task.scene] : undefined} />
      <Stage lesson={shown} scene={idx} board={board} note={note} lang={lang}>
        <div className="rise mt-6 flex flex-wrap gap-2.5" style={{ "--i": 5 } as React.CSSProperties}>
          {modelFor(current.title, lesson.topic) && <button type="button" onClick={() => setSolid(true)} className="btn-2"><Icon name="cube" />Turn it in 3D</button>}
          <MemoryDraw code={code} index={idx} scene={current} />
          <button type="button" onClick={toggleLost} aria-pressed={!!lost[idx]} className="btn-2">{lost[idx] ? "Your teacher knows. Tap to undo" : "I'm lost here"}</button>
        </div>
      </Stage>

      <div className="mt-12 grid gap-x-20 gap-y-12 border-t border-line pt-9 lg:grid-cols-2">
        <section aria-label="Questions" className="space-y-10">
          {said.mcqs.map((q, qi) => {
            const p = picked[`${idx}-${qi}`];
            return (
              <div key={`${idx}-${qi}`} {...words}>
                <h3 className="!text-[clamp(1.25rem,1.8vw,1.5rem)]">{q.question}</h3>
                <Options options={q.options} picked={p?.choice ?? null} answer={p?.correct !== undefined ? q.answer_index : null} onPick={(oi) => answer(qi, oi)} waiting={<Spinner />} />
                {p && p.correct === undefined && !connected && <p className="mt-3 text-warn" role="status" lang="en" dir="ltr">No connection. Your answer will be sent when it&apos;s back.</p>}
                {p?.correct !== undefined && <p className="rise mt-4" role="status"><b className="block text-[1.1rem]" lang="en">{p.correct ? "That's right" : "Not this time"}</b>{q.why}{!p.correct && " This question will come back in your plan."}</p>}
              </div>
            );
          })}
        </section>

        <div className="space-y-12">
          <ExplainBox code={code} scene={idx} lang={want} />
          <section>
            <h3 className="!text-[1.45rem]">Ask a question</h3>
            <p className="mt-1 text-soft">Answered from your teacher&apos;s notes.</p>
            <form onSubmit={ask} className="mt-4 flex gap-2">
              <input value={question} onChange={(e) => setQuestion(e.target.value)} minLength={3} maxLength={500} required placeholder="What don't you get?" aria-label="Your question" className="field min-w-0 flex-1" />
              <MicButton mic={{ ...mic, flip: () => mic.flip(localeOf(want)) }} label="Say the question" />
              <button disabled={asking || question.trim().length < 3} className="btn min-w-20 !px-5">{asking ? <Spinner /> : "Ask"}</button>
            </form>
            {(error || mic.problem) && <p className="mt-2 text-bad" role="alert">{error || mic.problem}</p>}
            <ul aria-live="polite">
              {asked.map((a, i) => (
                <li key={asked.length - i} className="rise border-b border-line py-5 last:border-0">
                  <p className="text-soft">{a.question}</p>
                  <p className="mt-1.5" {...inLang(a.lang)}>{a.reply.answer}</p>
                  <ReadAloud text={a.reply.answer} lang={a.lang} />
                  {a.reply.sources.length > 0 && (
                    <details className="text-[15px] text-soft">
                      <summary className="cursor-pointer select-none py-2.5 hover:text-ink">From the notes ({a.reply.sources.length})</summary>
                      <ol className="space-y-2">{a.reply.sources.map((s) => <li key={s.position}>{s.text}…</li>)}</ol>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {idx === lesson.scenes.length - 1 && results.length > 0 && (
        <section className="rise mt-12 flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-raise p-6 sm:p-8">
          <p className="text-xl font-semibold tracking-tight">
            {score === results.length ? "All right so far. A few questions a day will keep it that way."
              : `You missed ${results.length - score}. ${results.length - score === 1 ? "It's" : "They're"} already in your plan.`}
          </p>
          <Link href="/me" className="btn">See my plan</Link>
        </section>
      )}

      {drawnOn.length > 0 && (
        <section className="mt-12 border-t border-line pt-9">
          <h3 className="!text-[1.45rem]">From the whiteboard</h3>
          <p className="mt-1 text-soft">What your teacher drew in this lesson. It stays here.</p>
          <div className="mt-4 flex flex-wrap gap-2">{drawnOn.map((p) => <button key={p} type="button" onClick={() => setOpened(opened === p ? "" : p)} aria-pressed={opened === p} className="chip">{pageName(p)}</button>)}</div>
          {opened && drawnOn.includes(opened) && <div className="rise mt-5"><Sheet key={opened} strokes={board.at(opened)} visual={opened[0] === "s" ? lesson.scenes[Number(opened.slice(1))]?.visual : null} label={`Whiteboard, ${pageName(opened)}`} wide className="sheet-page !mx-0">{opened[0] === "n" && <NotePage note={openedNote} lesson={shown} />}</Sheet></div>}
        </section>
      )}

      <section className="mt-12 grid gap-x-20 gap-y-8 border-t border-line pt-9 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <h3 className="!text-[1.45rem]">Notes for this lesson</h3>
          <ul className="mt-2" {...words}>{shown.summary_notes.map((n, i) => <li key={i} className="border-b border-line py-3 last:border-0">{n}</li>)}</ul>
        </div>
        <div className="flex flex-wrap content-start gap-2.5 lg:flex-col">
          <p className="w-full text-[15px] text-soft">This lesson stays on this device and opens without internet.</p>
          <Link href={`/class/${code}/story`} className="btn-2"><Icon name="play" />Hear it as a story</Link>
          <Link href={`/class/${code}/revise`} className="btn-2"><Icon name="again" />Revise this lesson</Link>
          <button type="button" onClick={() => setWork(true)} className="btn-2"><Icon name="many" />Use it for real</button>
          <Link href={`/class/${code}/handout`} className="btn-2"><Icon name="print" />Print it</Link>
        </div>
      </section>

      {work && <AtWork topic={lesson.topic} lang={lang} onClose={closeWork} />}
      {toast && <div role="status" className="rise fixed inset-x-0 bottom-6 z-40 mx-auto w-fit max-w-[90vw] rounded-xl bg-ink px-5 py-3 text-center font-medium text-page">{toast}</div>}
    </div>
  );
}
