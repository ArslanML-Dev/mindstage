"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Chart from "./Chart";
import GrainView from "./GrainView";
import { MakingText, useMaking } from "./GenerateProgress";
import { DrawPad } from "./DrawPad";
import SceneView from "./SceneView";
import Icon from "./Icon";
import FieldError from "./FieldError";
import Glide from "./Glide";
import MicButton from "./MicButton";
import ModelCard from "./ModelCard";
import { showTour } from "./Tour";
import { FIGURES, type FigureName } from "@/lib/figures";
import { useListen } from "@/lib/listen";
import { modelById, modelFor, MODELS, say } from "@/lib/models";
import type { V3 } from "@/lib/solid";
import type { Stroke } from "@/lib/ink";
import { SAMPLES } from "@/lib/samples";
import { useMakeLesson } from "@/lib/useMakeLesson";

const TURNS = ["heart", "solar", "cell", "earth", "dna"].map((id) => modelById(id)!);
const CHIPS = ["How the heart beats", "Why magnets pull", "How a volcano erupts", "Why the sky is blue"];

/** The first screen: a classroom wall with a chart worth looking at, the box that turns any topic into a lesson, and what else people come to do. */
export function Hero() {
  const { making, error, make } = useMakeLesson(), { step, k } = useMaking(!!making);
  const [topic, setTopic] = useState(""), [turn, setTurn] = useState(0), [website, setWebsite] = useState(""), [held, setHeld] = useState(false), [hand, setHand] = useState(0), [focus, setFocus] = useState(-1);
  const mic = useListen(setTopic), known = modelFor(making || topic), model = known ?? TURNS[turn], open = model.open ? hand : 0, lab = model.open ? model.lab?.start ?? 0.5 : hand;
  useEffect(() => {
    if (topic || making || held || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => { if (window.scrollY < window.innerHeight * 0.5 && !document.hidden) setTurn((t) => (t + 1) % TURNS.length); }, 9000);
    return () => clearInterval(id);
  }, [topic, making, held]);
  const plate = useMemo<V3>(() => [0, 0.13, 0.76 - 0.2 * open], [open]); // room for the parts that move apart
  useEffect(() => { setFocus(-1); setHand(model.open ? 0 : model.lab?.start ?? 0); }, [model]);

  return (
    <section className="painted under-header bleed">
      <div className="scene-head hero-head">
        {making ? <div className="min-w-0"><MakingText title={making} step={step} k={k} /></div> : (
          <div className="min-w-0">
            <h1>Bring the spark back to class</h1>
            <p className="lead mt-5 max-w-[500px]">Type any topic. MindStage draws it as a lesson that moves, for your classroom board, and shows you who understood it.</p>
            <form onSubmit={(e) => { e.preventDefault(); window.scrollTo({ top: 0 }); void make({ topic, website }); }} className="ask-row mt-7 max-w-[600px]">
              <span className="flex min-w-0 flex-1"><input value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic" aria-invalid={!!error} aria-describedby="topic-error" placeholder="What are you teaching?" maxLength={120} autoComplete="off" /><MicButton mic={mic} label="Say the topic" /></span>
              <button className="btn">Make the lesson</button>
              <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="!absolute !-left-[9999px] !h-0 !min-h-0 !w-0 opacity-0" />
            </form>
            <FieldError id="topic-error">{error || mic.problem}</FieldError>
            <div className="mt-3.5 flex flex-wrap gap-2">
              {CHIPS.map((t) => <button key={t} type="button" className="chip" aria-pressed={topic === t} onClick={() => setTopic(topic === t ? "" : t)}>{t}</button>)}
            </div>
            <p className="mt-4 text-[15px] text-soft">No account needed. <Link href="/board?notes" className="inline-block py-2.5 text-ink underline underline-offset-4">Use my own notes</Link> or <button type="button" onClick={showTour} className="py-2.5 text-ink underline underline-offset-4">see how it works</button></p>
          </div>
        )}
        <Chart model={model} named={!making || !!known} shift={plate} clarity={making ? 0.12 + k * 0.7 : 1} labels={!making} focus={focus} onFocus={(p) => { setFocus(p); setHeld(true); }} open={open} lab={lab}>
          {!making && (model.open || model.lab) && <div className="absolute inset-x-5 bottom-1 flex items-end gap-6">
            <label className="min-w-0 flex-1"><b className="font-semibold">{say(model.open ?? model.lab!.label, false)}</b>
              <input type="range" min={0} max={100} value={hand * 100} onChange={(e) => { setHand(+e.target.value / 100); setHeld(true); }} style={{ "--at": `${hand * 100}%` } as React.CSSProperties} /></label>
            <Link href={`/explore/${model.id}`} className="btn-2 btn-small mb-1 shrink-0">Full chart<Icon name="fwd" /></Link>
          </div>}
        </Chart>
      </div>
      <div className="dado">{!making && <Tasks />}</div>
    </section>
  );
}

const TASKS: [string, string, string][] = [
  ["/board", "Teach today", "A lesson for the board in a minute"], ["/plan", "Plan a chapter", "Every period, with dates"], ["/reading", "Check reading", "Who can read and count yet"],
  ["/explore", "Explore in 3D", "Hearts, atoms, planets"], ["/stuck", "I'm stuck", "Hints first, then the answer"], ["/join", "Join my class", "With the teacher's code"],
];
/** What people come to do, one tap away. */
function Tasks() {
  return <ul className="tasks">{TASKS.map(([href, name, text]) => <li key={href}><Link href={href}><b>{name}</b>{text}</Link></li>)}</ul>;
}

export function FirstModels() {
  return (
    <section className="py-20 md:py-28">
      <div className="flex flex-wrap items-end justify-between gap-4"><h2 className="big">Pick one up</h2><Link href="/explore" className="btn-2 btn-small">See all {MODELS.length}</Link></div>
      <div className="rail pb-6">{MODELS.slice(0, 8).map((m) => <ModelCard key={m.id} model={m} />)}</div>
    </section>
  );
}

/** The whiteboard, to try before making anything: draw on the picture, or hide it and draw it from memory. */
export function TryBoard() {
  const drawn = SAMPLES.find((s) => s.scene.visual.type === "drawing") ?? SAMPLES[0];
  const [strokes, setStrokes] = useState<Stroke[]>([]), [hidden, setHidden] = useState(false);
  return (
    <section className="grid items-center gap-10 pb-20 md:pb-32 lg:grid-cols-[1.45fr_1fr] lg:gap-20">
      <DrawPad strokes={strokes} onStrokes={setStrokes} visual={hidden ? null : drawn.scene.visual} label="A whiteboard to try" />
      <div className="max-lg:order-first">
        <h2 className="big">Draw on it, together</h2>
        <p className="mt-5 text-soft">Every picture is a whiteboard. What the teacher draws appears on each student&apos;s phone, on the same spot, and stays with the lesson.</p>
        <p className="mt-4 text-soft">Then turn it round: ask the class to draw, and watch every sheet fill in at once.</p>
        <button type="button" onClick={() => { setHidden(!hidden); setStrokes([]); }} className="btn-2 mt-7">{hidden ? "Bring the picture back" : "Hide it and draw from memory"}</button>
      </div>
    </section>
  );
}

export function Pictures() {
  const [at, setAt] = useState(0);
  return (
    <section className="pb-20 md:pb-32">
      <h2 className="big">Each idea gets the picture that fits it</h2>
      <Glide className="mb-8 mt-6 flex flex-wrap gap-2" role="group" aria-label="Kinds of picture">
        {SAMPLES.map((s, i) => <button key={s.name} type="button" className="chip" aria-pressed={i === at} onClick={() => setAt(i)}>{s.name}</button>)}
      </Glide>
      <div className="md:min-h-[560px]"><SceneView scene={SAMPLES[at].scene} /></div>
    </section>
  );
}

/** Four small drawings in a row, each as clear as its number. */
export function ClarityRow({ items }: { items: { big: string; text: string; figure: FigureName; k: number }[] }) {
  return (
    <ol className="grid grid-cols-2 gap-x-5 gap-y-6 sm:grid-cols-4 lg:gap-8">
      {items.map((it) => (
        <li key={it.big + it.text}>
          <GrainView figure={FIGURES[it.figure]} clarity={it.k} speed={0.7} count={1900} className="aspect-square w-full" />
          <b className="mt-1.5 block text-2xl font-semibold tracking-tight tabular-nums">{it.big}</b>
          <span className="block text-[15px] leading-snug text-soft">{it.text}</span>
        </li>
      ))}
    </ol>
  );
}
