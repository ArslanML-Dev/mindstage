"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import BackButton from "@/components/BackButton";
import Mark from "@/components/Mark";
import AtWork from "@/components/AtWork";
import Basics from "@/components/Basics";
import LanguagePicker from "@/components/LanguagePicker";
import Spinner from "@/components/Spinner";
import QRCode from "@/components/QRCode";
import Icon, { type IconName } from "@/components/Icon";
import { DrawWall } from "@/components/ClassDraws";
import { FIRST_INK } from "@/components/InkTools";
import ReadAloud from "@/components/ReadAloud";
import RoomTools, { TimerChip, useTimer } from "@/components/RoomTools";
import { BoardTools, Stage } from "@/components/Whiteboard";
import { useAccount } from "@/lib/account";
import { api, type AskOut } from "@/lib/api";
import { classKey } from "@/lib/classes";
import { localeOf, nameOf, useSaid } from "@/lib/language";
import { modelFor } from "@/lib/models";
import { useListen } from "@/lib/listen";
import { speak, voiceFor } from "@/lib/speak";
import { toast } from "@/lib/toast";
import { useDrawTask } from "@/lib/useDrawTask";
import { useInk } from "@/lib/useInk";
import { usePull } from "@/lib/usePull";
import { useLesson } from "@/lib/useLesson";
import { loadWall, useSolidSoon } from "@/lib/useSolidSoon";
import { useLive } from "@/lib/useLive";
import { useNotePage } from "@/lib/useNotePage";
import { stepsOf } from "@/lib/visualFigure";

const ModelWall = dynamic(loadWall); // the 3D viewer loads when someone opens it

/** A choice this board remembers from lesson to lesson: yes, no, or not made yet. */
const chosen = (name: string) => { try { const v = localStorage.getItem(`mindstage-${name}`); return v === null ? null : v === "yes"; } catch { return null; } };
const choose = (name: string, on: boolean) => { try { localStorage.setItem(`mindstage-${name}`, on ? "yes" : "no"); } catch { /* storage blocked */ } };


/**
 * The classroom board: one idea at a time, big enough for the back row. Keyboard (or a clicker) moves on, the
 * board can read aloud, notes build up as the lesson goes, and the room can ask it a doubt out loud. If any
 * students did join online, they follow the same idea.
 */
export default function Board({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const { data, error, missing } = useLesson(code);
  const { want, setWant, lang, lesson: shown, busy: translating } = useSaid(code, data);
  useSolidSoon(data?.lesson);
  const [scene, setScene] = useState(0);
  const account = useAccount();
  const [token, setToken] = useState<string | null>(null);
  const [showNotes, setShowNotes] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [showRoom, setShowRoom] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [ink, setInk] = useState(FIRST_INK);
  const [wall, setWall] = useState(false);
  const [solid, setSolid] = useState(false);
  const [basics, setBasics] = useState(false), closeBasics = useCallback(() => setBasics(false), []);
  const [work, setWork] = useState(false), closeWork = useCallback(() => setWork(false), []);
  const closeSolid = useCallback(() => setSolid(false), []);
  const closePanels = () => { setAskOpen(false); setShowNotes(false); setShowQR(false); setShowRoom(false); };
  const pull = usePull(closePanels);
  const [students, setStudents] = useState<string[]>([]);
  const [spoken, setSpoken] = useState<number>();
  const [build, setBuild] = useState(false); // pictures and notes appear one part at a time
  const [built, setBuilt] = useState({ on: "", at: 0 });
  const timer = useTimer();
  const [pointing, setPointing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<AskOut | null>(null);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState("");
  const [origin, setOrigin] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);

  useEffect(() => { setToken(classKey(code)); setOrigin(window.location.origin); }, [code, account?.email, data?.lesson_id]);
  const board = useRef<ReturnType<typeof useInk>>(null!), draws = useRef<ReturnType<typeof useDrawTask>>(null!);
  const local = useRef(false); // opened from this device, its class not joined yet
  if (data && !data.lesson_id) local.current = true;
  const { send, connected } = useLive(code, `role=teacher&token=${encodeURIComponent(token ?? "")}`, (m) => {
    if (local.current && (m.type === "scene" || m.type === "page")) return; // the board is ahead of a class made a moment ago
    if (m.type === "scene") setScene(m.index);
    if (m.type === "presence") setStudents(m.students);
    board.current.onMessage(m);
    draws.current.onMessage(m);
  }, token !== null && !!data?.lesson_id);

  board.current = useInk(code, data?.lesson_id, connected, token);
  draws.current = useDrawTask(code, data?.lesson_id, connected, { "x-teacher-token": token ?? "" });
  const { setPage, page } = board.current;
  const note = useNotePage(code, data?.lesson_id, page, token), noteCount = data?.note_pages ?? 0, own = page[0] === "n" ? Number(page.slice(1)) : 0;
  useNotePage(code, data?.lesson_id, noteCount > own ? `n${own + 1}` : "", token); // fetched ahead, so it opens at once
  const lastNote = useRef("n1");
  if (own) lastNote.current = page;

  // A lesson made from the teacher's own notes opens as a whiteboard: pens out, one part at a time, unless they chose otherwise.
  useEffect(() => {
    if (!data?.lesson_id) return;
    setDrawing(chosen("pens") ?? (noteCount > 0 && window.innerWidth > 860));
    setBuild(chosen("build") ?? noteCount > 0);
  }, [data?.lesson_id, noteCount]);
  const pens = (on: boolean) => { setDrawing(on); choose("pens", on); if (on) setPointing(false); };

  const total = data?.lesson.scenes.length ?? 0;
  const goto = useCallback((i: number) => {
    if (!total) return;
    const next = Math.max(0, Math.min(total - 1, i));
    setScene(next);
    setPage("");
    send({ type: "goto", index: next });
  }, [send, total, setPage]);
  const openPage = (page: string) => { setPage(page); send({ type: "page", page }); };

  useEffect(() => {
    if (!connected || !local.current) return;
    const id = setTimeout(() => { local.current = false; send({ type: "goto", index: scene }); if (page) send({ type: "page", page }); }, 400);
    return () => clearTimeout(id);
  }, [connected, scene, page]); // eslint-disable-line react-hooks/exhaustive-deps -- `send` always reaches the open socket

  // How much of the picture, or of the page of notes, has been built so far.
  const showing = `${scene}/${page}`, steps = own ? Math.max(1, note.page?.lines.length ?? 1) : page || !data ? 1 : stepsOf(data.lesson.scenes[Math.min(scene, total - 1)].visual);
  const at = Math.min(built.on === showing ? built.at : 0, steps - 1), more = build && at < steps - 1;
  const forward = () => {
    if (own && !note.page && !note.problem) return; // still opening: a quick second press must not skip the page
    if (more) setBuilt({ on: showing, at: at + 1 });
    else if (own) openPage(own < noteCount ? `n${own + 1}` : "");
    else goto(scene + 1);
  };
  const backward = () => {
    if (build && at > 0) return setBuilt({ on: showing, at: at - 1 });
    const before = own > 1 ? `n${own - 1}` : "";
    if (own) { setBuilt({ on: `${scene}/${before}`, at: 99 }); openPage(before); }
    else if (scene > 0) { setBuilt({ on: `${scene - 1}/`, at: 99 }); goto(scene - 1); }
  };
  const step = (on: boolean) => { setBuild(on); choose("build", on); setBuilt({ on: showing, at: 0 }); };

  const quiet = useRef(() => {});
  const stopSpeaking = () => { quiet.current(); setSpeaking(false); setSpoken(undefined); };
  function narrate() {
    if (!shown || !("speechSynthesis" in window)) return;
    if (speaking) return stopSpeaking();
    const s = shown.scenes[scene], voice = voiceFor(lang);
    if (voice === null && lang !== "en") { toast(`This device has no ${nameOf(lang)} voice`, { bad: true }); return; }
    quiet.current = speak(`${s.title}. ${s.story} ${s.analogy}`, { lang: localeOf(lang), voice: voice ?? undefined, onAt: setSpoken, onEnd: stopSpeaking });
    setSpeaking(true);
    setBuilt({ on: showing, at: 99 }); // the voice lights up the parts, so all of them have to be there
  }
  useEffect(() => stopSpeaking, [scene, lang]);

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else stage.current?.requestFullscreen().catch(() => {});
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement).tagName)) { if (e.key === "Escape") setAskOpen(false); return; }
      const k = e.key.toLowerCase();
      if (wall && k === "escape") return setWall(false);
      if (wall || solid || basics) return;
      if (["arrowright", " ", "pagedown"].includes(k)) { e.preventDefault(); forward(); }
      else if (["arrowleft", "pageup"].includes(k)) { e.preventDefault(); backward(); }
      else if (wall || e.ctrlKey || e.metaKey) return;
      else if (k === "3") setSolid(true);
      else if (k === "f") toggleFullscreen();
      else if (k === "d") pens(!drawing);
      else if (k === "b") step(!build);
      else if (k === "m" && noteCount) openPage(own ? "" : lastNote.current);
      else if (k === "e") { e.preventDefault(); setWall(true); }
      else if (k === "n") { setShowNotes((v) => !v); setAskOpen(false); setShowQR(false); setShowRoom(false); }
      else if (k === "l") setPointing((v) => !v);
      else if (k === "q") { setShowQR((v) => !v); setAskOpen(false); setShowNotes(false); setShowRoom(false); }
      else if (k === "?" || k === "a") { e.preventDefault(); setAskOpen(true); setShowNotes(false); setShowQR(false); setShowRoom(false); }
      else if (k === "escape") { setAskOpen(false); setShowQR(false); setShowNotes(false); setShowRoom(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // The pointer follows the mouse or pen without re-rendering React on every move.
  function movePointer(e: React.PointerEvent) {
    if (!pointing || !dot.current) return;
    const r = stage.current!.getBoundingClientRect();
    dot.current.style.setProperty("--x", `${e.clientX - r.left}px`);
    dot.current.style.setProperty("--y", `${e.clientY - r.top}px`);
  }

  const mic = useListen(setQuestion, (heard) => void ask(heard));
  async function ask(q: string) {
    if (q.trim().length < 3) return;
    if (!data?.lesson_id) { setAskError("Still connecting. Try again in a few seconds."); return; }
    setAsking(true);
    setAskError("");
    setAnswer(null);
    try {
      setAnswer(await api<AskOut>(`/api/classrooms/${code}/ask`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ student: "The class", question: q.trim(), lang: want }),
      }));
    } catch (e) {
      setAskError((e as Error).message);
    } finally {
      setAsking(false);
    }
  }

  if (error && !missing) {
    return (
      <div className="mt-20 text-center">
        <p role="alert">{error}</p>
        <button onClick={() => window.location.reload()} className="btn mt-5">Try again</button>
      </div>
    );
  }
  const noClass = error.startsWith("No class"); // a mistyped or deleted code, not a class waiting for its lesson
  if (error) {
    return (
      <div className="mx-auto max-w-xl py-14">
        <h1>{noClass ? `There's no class ${code}` : "There's no lesson here yet"}</h1>
        <p className="lead mt-4">
          {noClass ? "Check the code, or start from a topic." : token !== null ? "Add your notes to this class, or start from a topic." : "If this class is yours, sign in to add its lesson. Or start one of your own from any topic."}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {noClass ? null : token !== null ? <Link href={`/teach/${code}`} className="btn">Add notes to class {code}</Link>
            : <Link href={`/signin?next=/board/${code}`} className="btn">Sign in</Link>}
          <Link href="/board" className={noClass ? "btn" : "btn-2"}>Start from a topic</Link>
        </div>
      </div>
    );
  }
  if (!data || !shown) return <div className="grid gap-10 py-8 md:grid-cols-2" role="status" aria-label="Opening the lesson"><div className="shimmer h-[56vh]" /><div className="space-y-4 self-center"><div className="shimmer h-16" /><div className="shimmer h-40" /></div></div>;

  const { lesson } = data;
  const s = lesson.scenes[Math.min(scene, total - 1)];
  const notesShown = Math.max(1, Math.ceil(((scene + 1) / total) * lesson.summary_notes.length));
  const joinUrl = `${origin}/class/${code}`;
  const only = (panel: "ask" | "notes" | "join" | "room") => { setShowRoom(panel === "room" && !showRoom); setAskOpen(panel === "ask" && !askOpen); setShowNotes(panel === "notes" && !showNotes); setShowQR(panel === "join" && !showQR); };
  const model = modelFor(s.title, lesson.topic);
  const tools: [string, IconName, boolean, () => void, string][] = [
    ...(noteCount ? [["My notes", "file", own > 0, () => openPage(own ? "" : lastNote.current), "Your own pages on the board (M)"] as [string, IconName, boolean, () => void, string]] : []),
    [speaking ? "Stop" : "Listen", speaking ? "stop" : "sound", speaking, narrate, "Read this aloud"],
    ["Ask", "ask", askOpen, () => only("ask"), "Ask the board a question (A)"],
    ["Notes", "notes", showNotes, () => only("notes"), "Class notes so far (N)"],
    ["Point", "point", pointing, () => { setPointing(!pointing); setDrawing(false); }, "A big pointer the back row can see (L)"],
    ["Draw", "pen", drawing, () => pens(!drawing), "Draw on the lesson, or on a blank page (D)"],
    ["Step by step", "play", build, () => step(!build), "Pictures and notes appear one part at a time as you press Next (B)"],
    ["Everyone draws", "many", false, () => setWall(true), "Give the class something to draw, and see every sheet (E)"],
    ...(model ? [["In 3D", "cube", false, () => setSolid(true), `Turn and open the ${model.name[0].toLowerCase().replace("dna", "DNA")} (3)`] as [string, IconName, boolean, () => void, string]] : []),
    ["Class", "clock", showRoom, () => only("room"), "Timer, groups, and pick someone to answer"],
    ["Join code", "join", showQR, () => only("join"), "Let students follow on their phones (Q)"],
    ["Full screen", "full", false, toggleFullscreen, "Full screen (F)"],
  ];

  return (
    <div ref={stage} onPointerMove={movePointer} className="board handoff bleed !px-0">
      <header className="flex items-center justify-between gap-3 px-[clamp(20px,3vw,56px)] py-1.5">
        <div className="flex min-w-0 items-center gap-1 max-sm:hidden"><BackButton /><Link href="/" aria-label="MindStage home" className="grid h-11 w-11 shrink-0 place-items-center"><Mark className="h-8 w-8" /></Link><p className="min-w-0 truncate text-[1.05rem]">{lesson.topic}</p></div>
        <div className="flex gap-0.5 max-sm:w-full max-sm:justify-between max-sm:overflow-x-auto">
          <BackButton className="sm:hidden" />
          {tools.map(([label, icon, on, run, title]) => (
            <button key={title} type="button" onClick={run} title={title} aria-label={label} aria-pressed={on} className={`tool ${label === "Point" ? "max-md:hidden" : ""}`}><Icon name={icon} /><span className={`hidden ${["My notes", "Draw", "Step by step"].includes(label) ? "xl:inline" : "min-[1640px]:inline"}`}>{label}</span></button>
          ))}
          <LanguagePicker value={want} onChange={setWant} busy={translating} className="shrink-0" />
        </div>
      </header>

      <div data-stage onPointerDownCapture={(e) => { if (e.pointerType === "pen" && !drawing) pens(true); }} className="grid items-center px-[clamp(20px,3vw,56px)] py-3 [&>.idea-drawing]:self-stretch"><Stage lesson={shown} scene={Math.min(scene, total - 1)} board={board.current} ink={drawing || board.current.page ? ink : null} big spoken={spoken} note={note} upto={build ? at : undefined} lang={lang}>
        {scene === 0 && <button type="button" onClick={() => { stopSpeaking(); setBasics(true); }} className="btn-2 mt-6"><Icon name="ask" />Check the basics first</button>}
        {scene > 0 && scene === total - 1 && !data.writing && <button type="button" onClick={() => { stopSpeaking(); setWork(true); }} className="btn-2 mt-6"><Icon name="many" />Use it for real</button>}
      </Stage></div>
      <TimerChip timer={timer} />
      {wall && <DrawWall draws={draws.current} scene={s} index={Math.min(scene, total - 1)} students={students.length} hideNames onClose={() => setWall(false)} />}

      {basics && <Basics topic={lesson.topic} lang={lang} onClose={closeBasics} />}
      {work && <AtWork topic={lesson.topic} lang={lang} onClose={closeWork} />}
      {solid && model && <ModelWall model={model} onClose={closeSolid} />}

      <footer className="sticky bottom-0 z-10 border-t border-line bg-page px-[clamp(20px,3vw,56px)] pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5">
        {(drawing || board.current.page) && <div className="mb-2 border-b border-line pb-2"><BoardTools scene={scene} board={board.current} ink={ink} onInk={setInk} topic={lesson.topic} notes={noteCount} onPage={openPage} onDone={() => { pens(false); if (board.current.page) openPage(""); }} /></div>}
        <div className="flex items-center gap-3 sm:gap-5">
        <button type="button" onClick={backward} disabled={scene === 0 && !own && !(build && at > 0)} aria-label="Back" className="icon-btn"><Icon name="back" /></button>
        <ol className="flex flex-1 gap-2">
          {shown.scenes.map((sc, i) => (
            <li key={i} className="flex-1">
              <button type="button" onClick={() => goto(i)} aria-label={`Idea ${i + 1}: ${sc.title}`} aria-current={i === scene ? "step" : undefined} className={`flex min-h-11 w-full flex-col justify-start pt-1 text-left text-[15px] leading-tight ${i === scene ? "font-semibold" : "text-soft"}`}>
                <span className="block h-1.5 w-full overflow-hidden rounded-full bg-line"><i className="block h-full origin-left bg-main transition-transform duration-300" style={{ transform: `scaleX(${i < scene ? 1 : i > scene ? 0 : build && !page ? (at + 1) / steps : 1})` }} /></span>
                <span lang={lang} className="mt-2 hidden xl:line-clamp-2">{sc.title}</span>
              </button>
            </li>
          ))}
          {data.writing && <li className="flex-1 pt-1 text-[15px] leading-tight text-soft" role="status"><span className="shimmer block h-1.5 w-full rounded-full" /><span className="mt-2 hidden xl:block">Writing the next ideas</span></li>}
        </ol>
        {own || more ? <button type="button" onClick={forward} className="btn">Next<Icon name="fwd" /></button> : data.writing && scene + 1 >= total ? <button type="button" disabled className="btn"><Spinner />Next</button> : scene + 1 < total ? <button type="button" onClick={forward} className="btn">Next<Icon name="fwd" /></button> : <Link href="/board" className="btn-2">New lesson</Link>}
        </div>
      </footer>

      {pointing && <div ref={dot} className="pointer-events-none absolute left-0 top-0 z-20 hidden h-[clamp(28px,2.6vw,56px)] w-[clamp(28px,2.6vw,56px)] rounded-full border-4 border-page bg-main md:block" style={{ transform: "translate(calc(var(--x, 50vw) - 50%), calc(var(--y, 40vh) - 50%))" }} aria-hidden />}

      {(askOpen || showNotes || showQR || showRoom) && (
        <aside data-pull className={`rise fixed inset-x-0 bottom-0 z-30 max-h-[78svh] overflow-y-auto rounded-t-2xl border-t-[1.5px] border-line bg-page p-6 pb-[calc(24px+env(safe-area-inset-bottom))] sm:absolute sm:inset-x-auto sm:bottom-24 sm:right-[clamp(12px,3vw,56px)] sm:rounded-2xl sm:border-[1.5px] sm:pb-6 sm:shadow-[0_18px_50px_#1f162826] ${askOpen ? "sm:w-[min(680px,60vw)]" : "sm:w-[min(460px,60vw)]"}`}
          role="dialog" aria-label={askOpen ? "Ask the board" : showNotes ? "Class notes" : showRoom ? "Class tools" : "Join code"}>
          <div className="grip" {...pull} aria-hidden />
          <button type="button" onClick={closePanels} aria-label="Close" className="icon-btn absolute right-3 top-3"><Icon name="close" /></button>
          {askOpen && (
            <>
              <h3 className="!text-[1.45rem]">Ask about this lesson</h3>
              <form onSubmit={(e) => { e.preventDefault(); void ask(question); }} className="mt-4 flex gap-2">
                <input value={question} onChange={(e) => setQuestion(e.target.value)} autoFocus maxLength={500} placeholder="Type or say a question" aria-label="Question" className="field min-w-0 flex-1 !text-[1.15rem]" />
                <button type="button" onClick={() => mic.flip(localeOf(want))} aria-pressed={mic.on} aria-label={mic.on ? "Stop listening" : "Say the question"} title="Say the question" className={`btn-2 !px-3.5 ${mic.on ? "listening" : ""}`}><Icon name="mic" /></button>
                <button disabled={asking} className="btn !px-5">Ask</button>
              </form>
              <div aria-live="polite">
                {(mic.on || mic.writing) && <p className="mt-3 text-soft">{mic.on ? "Listening. Speak, then pause." : "Writing it down"}</p>}
                {asking && <p className="mt-5 flex items-center gap-3 text-soft"><Spinner /> Looking in today&apos;s notes</p>}
                {(askError || mic.problem) && <p className="mt-4 text-bad" role="alert">{askError || mic.problem}</p>}
                {answer && (
                  <div className="rise mt-5">
                    <p className="text-[clamp(1.2rem,1.5vw,1.8rem)] leading-normal" dir="auto">{answer.answer}</p>
                    <ReadAloud text={answer.answer} lang={want} />
                    {answer.sources.length > 0 && (
                      <details className="mt-3 text-soft">
                        <summary className="cursor-pointer py-2.5">From the class notes ({answer.sources.length})</summary>
                        <ol className="space-y-2">{answer.sources.map((src) => <li key={src.position}>{src.text}…</li>)}</ol>
                      </details>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
          {showRoom && <RoomTools timer={timer} students={students} />}
          {showNotes && (
            <>
              <h3 className="!text-[1.45rem]">Class notes so far</h3>
              <ol className="mt-3 text-[1.08rem] leading-snug">{shown.summary_notes.slice(0, notesShown).map((n, i) => <li key={i} className="border-t border-line py-3 first:border-0">{n}</li>)}</ol>
              <Link href={`/class/${code}/handout`} target="_blank" className="btn-2 btn-small mt-3"><Icon name="print" />Print the notes</Link>
            </>
          )}
          {showQR && (
            <div className="grid justify-items-center text-center">
              <h3 className="!text-[1.45rem]">Follow on your phone</h3>
              <div className="mt-4">{origin && <QRCode text={joinUrl} size={220} label={`QR code to join this class at ${joinUrl}`} />}</div>
              <p className="mt-4 text-soft">Scan it, or open {origin.replace(/^https?:\/\//, "")}/join and type</p>
              {!data.lesson_id && <p className="order-last mt-2 text-soft" role="status">Students can join in a few seconds.</p>}
              <p className="text-[2.6rem] font-semibold leading-tight tracking-[.1em]">{code}</p>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
