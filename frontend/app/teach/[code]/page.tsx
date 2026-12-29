"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import CopyButton from "@/components/CopyButton";
import Icon from "@/components/Icon";
import NotesInput from "@/components/NotesInput";
import QRCode from "@/components/QRCode";
import CueCard from "@/components/CueCard";
import GenerateProgress from "@/components/GenerateProgress";
import InsightsPanel from "@/components/InsightsPanel";
import { DrawWall } from "@/components/ClassDraws";
import { FIRST_INK } from "@/components/InkTools";
import { BoardTools, Stage } from "@/components/Whiteboard";
import { useAccount } from "@/lib/account";
import { api, ApiError, type LessonOut, type Report } from "@/lib/api";
import { classKey } from "@/lib/classes";
import { SAMPLE_NOTES } from "@/lib/sample";
import { useDrawTask } from "@/lib/useDrawTask";
import { addNotes } from "@/lib/pdfPages";
import { lightFile } from "@/lib/photo";
import { useInk } from "@/lib/useInk";
import { useNotePage } from "@/lib/useNotePage";
import { useRest } from "@/lib/useLesson";
import { useLive, type LiveMessage } from "@/lib/useLive";

type Stats = Record<string, number[]>; // "scene-question" -> counts per option
type Doubt = { student: string; question: string; answer: string };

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
  const [showCode, setShowCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const [joinUrl, setJoinUrl] = useState("");
  const [autopilot, setAutopilot] = useState(false);
  const [pace, setPace] = useState(45); // seconds per scene on autopilot
  const [left, setLeft] = useState(0);
  const [drawing, setDrawing] = useState(false);
  const [ink, setInk] = useState(FIRST_INK);
  const [wall, setWall] = useState(false);
  const live = useRef<{ board: ReturnType<typeof useInk>; draws: ReturnType<typeof useDrawTask> }>(null!);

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

  useRest(code, data, setData);

  const onMessage = (m: LiveMessage) => {
    live.current.board.onMessage(m);
    live.current.draws.onMessage(m);
    if (m.type === "scene") setScene(m.index);
    if (m.type === "presence") setStudents(m.students);
    if (m.type === "stats") setStats((s) => ({ ...s, [`${m.scene}-${m.question}`]: m.counts }));
    if (m.type === "lost") setLost((l) => ({ ...l, [m.scene]: m.count }));
    if (m.type === "doubt") setDoubts((d) => [{ student: m.student, question: m.question, answer: m.answer }, ...d]);
  };
  const { connected, send } = useLive(code, `role=teacher&token=${encodeURIComponent(token ?? "")}`, onMessage, token != null);
  const board = useInk(code, data?.lesson_id, connected, token), draws = useDrawTask(code, data?.lesson_id, connected, { "x-teacher-token": token ?? "" });
  const note = useNotePage(code, data?.lesson_id, board.page, token);
  live.current = { board, draws };
  const { setPage } = board;

  const lesson = data?.lesson;
  const total = lesson?.scenes.length ?? 0;
  const goto = useCallback((i: number) => {
    if (!total) return;
    const next = Math.max(0, Math.min(total - 1, i));
    setScene(next); // move the teacher's screen at once; the server echo confirms it
    setPage("");
    send({ type: "goto", index: next });
  }, [send, total, setPage]);
  const openPage = (page: string) => { setPage(page); send({ type: "page", page }); };

  // Presenter shortcuts: ← → / space to move, F for full screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (!lesson || wall || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return;
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); goto(scene + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); goto(scene - 1); }
      if (e.key.toLowerCase() === "f") toggleFullscreen();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lesson, scene, goto, wall]);

  // On autopilot, move on every `pace` seconds, but wait while a real share of the
  // room is lost (2+ students and at least a quarter of them).
  const lostNow = lost[scene] ?? 0;
  const holdNow = autopilot && lostNow >= Math.max(2, Math.ceil(students.length * 0.25));
  const gotoRef = useRef(goto);
  useEffect(() => { gotoRef.current = goto; });
  useEffect(() => {
    if (!autopilot || !total) return;
    if (scene >= total - 1) { if (!data?.writing) setAutopilot(false); return; }
    if (holdNow) return;
    setLeft(pace);
    const tick = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    const move = setTimeout(() => gotoRef.current(scene + 1), pace * 1000);
    return () => { clearInterval(tick); clearTimeout(move); };
  }, [autopilot, scene, total, pace, holdNow, data?.writing]);

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else stage.current?.requestFullscreen().catch(() => {});
  }

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(), sent = file && (await lightFile(file));
    form.append("notes", notes);
    form.append("early", "true");
    if (sent) await addNotes(form, sent);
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
      <div className="mx-auto max-w-xl py-14">
        <h1 className="!text-[clamp(1.9rem,3.6vw,3rem)]">{account ? `Class ${code} belongs to someone else` : `Class ${code} isn't open on this device`}</h1>
        <p className="lead mt-4">{account ? "Only the account that made it can teach it." : "If it's yours, sign in, or open it on the device you made it on."}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {!account && <Link href={`/signin?next=/teach/${code}`} className="btn">Sign in</Link>}
          <Link href="/teach" className="btn-2">Start a new class</Link>
          <Link href={`/join?code=${code}`} className="btn-2">Join as a student</Link>
        </div>
      </div>
    );
  }

  const here = `${students.length} student${students.length === 1 ? "" : "s"} here`;
  const joining = (
    <div className="flex flex-wrap items-center gap-x-10 gap-y-6">
      {joinUrl && <QRCode text={joinUrl} size={150} label={`QR code: scan to join class ${code}`} />}
      <div>
        <p className="text-soft">Students scan this, or open {joinUrl.replace(/^https?:\/\//, "").replace(/\/class.*/, "")}/join and type</p>
        <p className="text-[clamp(2.6rem,6vw,4rem)] font-semibold leading-tight tracking-[.1em]">{code}</p>
        <div className="mt-2 flex flex-wrap gap-2"><CopyButton text={code} label="Copy the code" />{joinUrl && <CopyButton text={joinUrl} label="Copy the link" />}</div>
      </div>
    </div>
  );
  const who = students.length > 0 && <p className="mt-6 text-soft"><b className="text-ink">{here}.</b> {students.slice(0, 24).join(", ")}{students.length > 24 && ` and ${students.length - 24} more`}</p>;

  if (busy) return <GenerateProgress title="Your lesson" />;
  if (!lesson) {
    return (
      <div className="grid gap-14 py-4 lg:grid-cols-[1.5fr_1fr] lg:gap-20">
        <form onSubmit={generate}>
          <h1>Add your notes</h1>
          <p className="lead mt-4">They become the lesson: a drawing for each idea, questions and a summary. It takes under a minute.</p>
          <div className="mt-8"><NotesInput notes={notes} onNotes={setNotes} file={file} onFile={setFile} /></div>
          {error && <p className="mt-3 text-bad" role="alert">{error}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button disabled={notes.trim().length < 40 && !file} className="btn">Make the lesson</button>
            <button type="button" onClick={() => setNotes(SAMPLE_NOTES)} className="btn-2">Try sample notes</button>
            {data === null && confirmReplace && <button type="button" onClick={() => window.location.reload()} className="link min-h-11">Keep the current lesson</button>}
          </div>
        </form>
        <section aria-label="How students join" className="border-line max-lg:border-t max-lg:pt-10"><h2 className="mb-5">Let students in</h2>{joining}{who}</section>
      </div>
    );
  }

  const current = lesson.scenes[scene];
  return (
    <div className="pb-8">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-line pb-2">
        <p className="flex items-center gap-2 text-[15px] text-soft"><span className={`h-2.5 w-2.5 rounded-full ${connected ? "bg-good" : "bg-[var(--g-haldi)]"}`} aria-hidden />{connected ? here : "Connecting"}</p>
        <div className="flex gap-0.5 max-sm:-mx-2">
          <button onClick={() => setShowCode(!showCode)} aria-expanded={showCode} aria-pressed={showCode} className="tool"><Icon name="join" /><span className="font-semibold tracking-[.06em]">{code}</span></button>
          <button onClick={() => setDrawing(!drawing)} aria-pressed={drawing} aria-label="Draw" title="Draw on the lesson, or on a blank page" className="tool"><Icon name="pen" /><span className="max-md:hidden">Draw</span></button>
          <button onClick={() => setWall(true)} aria-label="Everyone draws" title="Give the class something to draw, and see every sheet" className="tool"><Icon name="many" /><span className="max-md:hidden">Everyone draws</span></button>
          <Link href={`/board/${code}`} className="tool" aria-label="Open on the classroom board"><Icon name="full" /><span className="max-lg:hidden">Open on the board</span></Link>
          <Link href={`/class/${code}/handout`} target="_blank" className="tool" aria-label="Print the lesson"><Icon name="print" /><span className="max-lg:hidden">Print</span></Link>
        </div>
      </div>
      {showCode && <div className="rise border-b border-line py-7">{joining}{who}</div>}

      <div ref={stage} className="bg-page [&:fullscreen]:overflow-y-auto [&:fullscreen]:p-10">
        <div data-stage className="py-5"><Stage lesson={lesson} scene={scene} board={board} ink={drawing || board.page ? ink : null} note={note} /></div>
        <div className="sticky bottom-0 z-10 border-t border-line bg-page pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5">
          {(drawing || board.page) && <div className="mb-2 border-b border-line pb-2"><BoardTools scene={scene} board={board} ink={ink} onInk={setInk} topic={lesson.topic} notes={data?.note_pages} onPage={openPage} onDone={() => { setDrawing(false); if (board.page) openPage(""); }} /></div>}
          <div className="flex items-center gap-3 sm:gap-5">
          <button onClick={() => goto(scene - 1)} disabled={scene === 0} aria-label="Previous idea" className="icon-btn"><Icon name="back" /></button>
          <ol className="flex flex-1 gap-2">
            {lesson.scenes.map((s, i) => (
              <li key={i} className="flex-1">
                <button onClick={() => goto(i)} aria-label={`Idea ${i + 1}: ${s.title}`} aria-current={i === scene ? "step" : undefined} title={s.title} className="grid min-h-11 w-full items-center">
                  <span className={`block h-1.5 rounded-full transition-colors duration-300 ${i <= scene ? "bg-main" : "bg-line"}`} />
                </button>
              </li>
            ))}
            {data?.writing && <li className="flex flex-1 items-center" role="status" aria-label="More ideas are being written"><span className="shimmer block h-1.5 w-full rounded-full" /></li>}
          </ol>
          <button onClick={toggleFullscreen} title="Full screen (F)" aria-label="Full screen" className="icon-btn max-sm:hidden"><Icon name="full" /></button>
          <button onClick={() => goto(scene + 1)} disabled={scene === total - 1} className="btn">{data?.writing && scene === total - 1 ? "Writing more" : "Next"}<Icon name="fwd" /></button>
          </div>
        </div>
      </div>
      {wall && <DrawWall draws={draws} scene={current} index={scene} students={students.length} hideNames={false} onClose={() => setWall(false)} />}

      {lostNow > 0 && <p key={lostNow} role="status" className="rise mt-3 rounded-xl bg-raise px-5 py-4"><b>{lostNow} student{lostNow === 1 ? " is" : "s are"} lost here.</b> Try the comparison again, or slow down.</p>}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-soft">
        <button onClick={() => setAutopilot(!autopilot)} aria-pressed={autopilot} className="btn-2 btn-small text-ink">
          <Icon name={autopilot ? "pause" : "play"} />{autopilot ? (holdNow ? "Waiting, too many are lost" : `Moving on in ${left}s`) : "Move on by itself"}
        </button>
        <label className="flex items-center gap-2">
          every
          <select value={pace} onChange={(e) => setPace(Number(e.target.value))} className="min-h-11 rounded-xl border-[1.5px] border-line bg-page px-2 text-ink">
            {[20, 45, 60, 90, 120].map((p) => <option key={p} value={p}>{p} seconds</option>)}
          </select>
        </label>
        <p className="text-[15px]">It waits when a quarter of the class taps “I&apos;m lost”.</p>
      </div>

      <div className="mt-12 grid gap-x-20 gap-y-14 border-t border-line pt-10 lg:grid-cols-2 [&>*]:min-w-0">
        <CueCard code={code} token={token} scene={scene} />
        <section>
          <h2 className="!text-[1.6rem]">Answers coming in</h2>
          {current.mcqs.map((q, qi) => {
            const counts = stats[`${scene}-${qi}`] ?? [0, 0, 0, 0];
            const sum = counts.reduce((a, b) => a + b, 0);
            const pct = sum ? Math.round((counts[q.answer_index] / sum) * 100) : null;
            return (
              <div key={qi} className="mt-5">
                <p className="font-semibold">{q.question}</p>
                <p className={`mt-0.5 ${pct === null || pct >= 70 ? "text-soft" : "text-warn"}`}>{pct === null ? "No answers yet" : `${pct}% right, ${sum} answer${sum === 1 ? "" : "s"}`}</p>
                <ul className="mt-3 space-y-2.5">
                  {q.options.map((o, oi) => (
                    <li key={oi}>
                      <span className="flex justify-between gap-3 text-[15px]"><span className={oi === q.answer_index ? "font-semibold text-good" : ""}>{o}{oi === q.answer_index && <Icon name="yes" className="ml-1.5 inline align-[-.15em]" />}</span><span className="tabular-nums">{counts[oi]}</span></span>
                      <span className="mt-1 block h-2 overflow-hidden rounded bg-raise" aria-hidden><span className={`block h-full origin-left rounded transition-transform duration-500 ${oi === q.answer_index ? "bg-good" : "bg-[var(--g-ink)]"}`} style={{ transform: `scaleX(${sum ? counts[oi] / sum : 0})` }} /></span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
        <section>
          <h2 className="!text-[1.6rem]">Questions from students</h2>
          <p className="mt-1 text-soft">Each was answered from your notes.</p>
          {doubts.length === 0 && <p className="mt-4">None yet. They appear here as soon as someone asks.</p>}
          <ul className="mt-2 max-h-96 overflow-y-auto pr-1">
            {doubts.map((d, i) => <li key={doubts.length - i} className="rise border-b border-line py-4 last:border-0"><p><b>{d.student}</b> asked: {d.question}</p><p className="mt-1 text-soft">{d.answer}</p></li>)}
          </ul>
        </section>
        <InsightsPanel code={code} token={token} />
      </div>

      <div className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line pt-6">
        <Link href={`/teach/${code}/marks`} className="link py-2.5">Each student&apos;s work and marks</Link>
        <Link href="/teach/overview" className="link py-2.5">What to teach again, across all your classes</Link>
        {confirmReplace ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-soft">Students move to the new lesson, and can still revise this one.</p>
            <button onClick={() => { setData(null); setNotes(""); setFile(null); }} className="btn-2 btn-small">Start a new lesson</button>
            <button onClick={() => setConfirmReplace(false)} className="link min-h-11">Cancel</button>
          </div>
        ) : <button onClick={() => setConfirmReplace(true)} className="link min-h-11">Teach a new lesson in this class</button>}
      </div>
    </div>
  );
}
