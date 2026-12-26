"use client";
import { useEffect, useRef, useState } from "react";
import { DrawingCheck, DrawPad } from "./DrawPad";
import Icon from "./Icon";
import Sheet from "./Sheet";
import type { Scene } from "@/lib/api";
import type { Stroke } from "@/lib/ink";
import type { DrawTaskState } from "@/lib/useDrawTask";

/** Teacher: ask everyone to draw, watch every sheet fill in, and put one up for the class to talk about. */
export function DrawWall({ draws, scene, index, students, hideNames, onClose }: { draws: DrawTaskState; scene: Scene; index: number; students: number; hideNames: boolean; onClose: () => void }) {
  const { task, sketches } = draws;
  const [prompt, setPrompt] = useState(""), [fresh, setFresh] = useState(false), [names, setNames] = useState(!hideNames), [large, setLarge] = useState<number | null>(null), [showing, setShowing] = useState(false), [error, setError] = useState("");
  const run = (work: Promise<unknown>) => work.then(() => setError("")).catch((e: Error) => setError(e.message));
  const ideas = [`Draw “${scene.title}” from memory`, "Draw it and name every part", "Work it out and show each step"];
  const one = sketches.find((s) => s.id === large), at = sketches.findIndex((s) => s.id === large);
  const open = (id: number | null) => { setLarge(id); setShowing(false); if (task?.shown) void run(draws.update({ show: 0 })); };
  const head = (title: React.ReactNode) => <div className="flex items-start justify-between gap-4"><h2 className="!text-[clamp(1.4rem,2.4vw,2.3rem)]">{title}</h2><button type="button" onClick={onClose} aria-label="Close" className="icon-btn"><Icon name="close" /></button></div>;

  if (!task || fresh) {
    const start = (text: string) => { if (text.trim().length > 2) run(draws.start(text.trim(), index).then(() => { setFresh(false); setPrompt(""); setLarge(null); })); };
    return (
      <section className="wall" aria-label="Everyone draws">
        {head("What should everyone draw?")}
        <p className="mt-2 max-w-[38em] text-soft">Each student gets a blank sheet on their phone. You see all of them here as they draw.</p>
        <form onSubmit={(e) => { e.preventDefault(); start(prompt); }} className="mt-6 flex max-w-3xl flex-wrap gap-2.5">
          <input value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={160} autoFocus placeholder="Draw a leaf and show where water goes" aria-label="What to draw" className="field !w-auto min-w-0 flex-1 basis-72 !text-[1.15rem]" />
          <button disabled={prompt.trim().length < 3} className="btn">Start</button>
        </form>
        <div className="mt-4 flex flex-wrap gap-2">{ideas.map((t) => <button key={t} type="button" onClick={() => start(t)} className="chip py-2 text-left">{t}</button>)}</div>
        {students === 0 && <p className="mt-6 text-warn">No students have joined yet. Show them the join code first.</p>}
        {error && <p className="mt-4 text-bad" role="alert">{error}</p>}
        {fresh && <button type="button" onClick={() => setFresh(false)} className="link mt-4 min-h-11">Back to the last one</button>}
      </section>
    );
  }
  return (
    <section className="wall" aria-label="Everyone draws">
      {head(task.prompt)}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <p className="text-soft"><b className="text-ink tabular-nums">{sketches.length}</b>{students > 0 && ` of ${Math.max(students, sketches.length)}`} {task.open ? "drawing" : "drew this"}</p>
        <button type="button" onClick={() => run(draws.update({ open: !task.open }))} className="btn-2 btn-small">{task.open ? "Stop drawing" : "Let them carry on"}</button>
        <button type="button" onClick={() => setNames(!names)} aria-pressed={names} className="btn-2 btn-small">Names</button>
        <button type="button" onClick={() => setFresh(true)} className="btn-2 btn-small">Ask for something else</button>
      </div>
      {error && <p className="mt-3 text-bad" role="alert">{error}</p>}
      {one ? (
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap items-center gap-2.5">
            <button type="button" onClick={() => open(null)} className="btn-2 btn-small"><Icon name="many" />All sheets</button>
            <button type="button" onClick={() => open(sketches[(at + sketches.length - 1) % sketches.length].id)} aria-label="Previous sheet" className="icon-btn"><Icon name="back" /></button>
            <button type="button" onClick={() => open(sketches[(at + 1) % sketches.length].id)} aria-label="Next sheet" className="icon-btn"><Icon name="fwd" /></button>
            <button type="button" onClick={() => { setShowing(!showing); run(draws.update({ show: showing ? 0 : one.id })); }} aria-pressed={showing} className="btn-2 btn-small">{showing ? "On every phone. Take it down" : "Show it on every phone"}</button>
            {names && <p className="font-semibold">{one.student}</p>}
          </div>
          <Sheet key={one.id} strokes={one.strokes} label={names ? `${one.student}'s drawing` : "One student's drawing"} className="sheet-page !mx-0" />
        </div>
      ) : sketches.length ? (
        <ul className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {sketches.map((s, i) => (
            <li key={s.id} className="rise">
              <button type="button" onClick={() => open(s.id)} aria-label={`Open ${names ? `${s.student}'s sheet` : `sheet ${i + 1}`}`} className="block w-full text-left">
                <Sheet strokes={s.strokes} label="" />
                {names && <span className="mt-1.5 block truncate">{s.student}</span>}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="lead mt-10">Sheets appear here as soon as someone starts.</p>}
    </section>
  );
}

/** Student: the teacher's drawing task. It saves itself, and once drawing stops it can be checked against the lesson. */
export function DrawTaskCard({ draws, code, scene }: { draws: DrawTaskState; code: string; scene?: Scene }) {
  const { task, sketches } = draws, saved = sketches[0]?.strokes;
  const [strokes, setStrokes] = useState<Stroke[]>([]), [state, setState] = useState<"" | "saving" | "saved" | "failed">(""), [seen, setSeen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined), touched = useRef(false), save = useRef(draws.save);
  save.current = draws.save;
  useEffect(() => { touched.current = false; setStrokes([]); setState(""); setSeen(false); }, [task?.id]);
  useEffect(() => { if (saved && !touched.current) setStrokes(saved); }, [saved]); // what they drew before a reload
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!task) return null;

  const send = (next: Stroke[], tries = 0) => {
    clearTimeout(timer.current);
    setState("saving");
    timer.current = setTimeout(() => save.current(next).then(() => setState("saved")).catch(() => { setState("failed"); if (tries < 8) timer.current = setTimeout(() => send(next, tries + 1), 3000); }), 700);
  };
  const draw = (next: Stroke[]) => { touched.current = true; setStrokes(next); send(next); };
  const shown = task.shown && (
    <div className="rise mb-8"><h2 className="mb-3 !text-[1.5rem]">Your teacher is showing this drawing</h2><Sheet strokes={task.shown} label="A classmate's drawing" /></div>
  );
  if (!task.open && !strokes.length) return shown || null;
  return (
    <section aria-label="Drawing task" className="mb-10 border-b border-line pb-10">
      {shown}
      <h2 className="focus-in !text-[clamp(1.5rem,2.8vw,2.2rem)]">{task.prompt}</h2>
      {task.open ? (
        <>
          <p className="mb-4 mt-1.5 text-soft" role="status">{state === "saved" ? "Your teacher can see it. Keep going." : state === "saving" ? "Sending" : state === "failed" ? "No connection. It will be sent when it's back." : "Your teacher sees this as you draw. Other students don't."}</p>
          <DrawPad strokes={strokes} onStrokes={draw} label="Your sheet" />
        </>
      ) : (
        <div className="mt-4 grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <Sheet strokes={strokes} visual={seen ? scene?.visual : null} label="Your drawing" />
          <div>
            <p className="mb-5 text-soft">Drawing has stopped. See how yours compares.</p>
            {scene && <button type="button" onClick={() => setSeen(!seen)} className="btn-2 mb-3">{seen ? "Hide the lesson's picture" : "Put the lesson's picture under it"}</button>}
            <DrawingCheck code={code} scene={task.scene} prompt={task.prompt} strokes={strokes} />
          </div>
        </div>
      )}
    </section>
  );
}
