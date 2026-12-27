"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import GrainView from "./GrainView";
import { MakingText, useMaking } from "./GenerateProgress";
import { DrawPad } from "./DrawPad";
import SceneView from "./SceneView";
import Icon, { type IconName } from "./Icon";
import FieldError from "./FieldError";
import Glide from "./Glide";
import MicButton from "./MicButton";
import ModelCard from "./ModelCard";
import { showTour } from "./Tour";
import SolidView, { skyOf } from "./SolidView";
import { FIGURES, type FigureName } from "@/lib/figures";
import { useListen } from "@/lib/listen";
import { modelById, modelFor, MODELS } from "@/lib/models";
import type { V3 } from "@/lib/solid";
import type { Stroke } from "@/lib/ink";
import { SAMPLES } from "@/lib/samples";
import { useMakeLesson } from "@/lib/useMakeLesson";

const TURNS = ["heart", "solar", "cell", "earth", "dna"].map((id) => modelById(id)!);
const CHIPS = ["Photosynthesis", "The human heart", "How a volcano erupts", "Magnetism"];

/** The first screen: a thing worth looking at, already moving, and the box that turns any topic into a lesson. */
export function Hero() {
  const { making, error, make } = useMakeLesson(), { step, k } = useMaking(!!making);
  const [topic, setTopic] = useState(""), [turn, setTurn] = useState(0), [website, setWebsite] = useState(""), [held, setHeld] = useState(false), [wide, setWide] = useState(true), [focus, setFocus] = useState(-1);
  const mic = useListen(setTopic), model = modelFor(making || topic) ?? TURNS[turn];
  useEffect(() => { const q = matchMedia("(min-width: 961px)"), set = () => setWide(q.matches); set(); q.addEventListener("change", set); return () => q.removeEventListener("change", set); }, []);
  useEffect(() => {
    if (topic || making || held || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => { if (window.scrollY < window.innerHeight * 0.5 && !document.hidden) setTurn((t) => (t + 1) % TURNS.length); }, 9000);
    return () => clearInterval(id);
  }, [topic, making, held]);
  useEffect(() => setFocus(-1), [model]);
  const shift = useMemo<V3>(() => (making ? [0, 0.14, 0.62] : wide ? [0.45, -0.03, 0.74] : [0, 0.44, 0.72]), [making, wide]);

  return (
    <section className={`hero night bleed ${making ? "is-making" : ""}`} style={{ ...skyOf(model), "--gx": wide && !making ? "72%" : "50%", "--gy": wide ? "48%" : "28%" } as React.CSSProperties}>
      <SolidView model={model} shift={shift} clarity={making ? 0.12 + k * 0.7 : 1} labels={!making && wide} focus={focus} onFocus={(p) => { setFocus(p); setHeld(true); }} className="!absolute inset-0" />
      <div className="hero-copy">
        <h1>See it, turn it, understand it</h1>
        <p className="lead mt-5 !max-w-[500px]">Name any topic. MindStage draws the lesson for your class, and shows you who understood it.</p>
        <form onSubmit={(e) => { e.preventDefault(); if (making) return; window.scrollTo({ top: 0 }); void make({ topic, website }); }} className="ask-row on-night mt-7">
          <span className="flex min-w-0 flex-1"><input value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic" aria-invalid={!!error} aria-describedby="topic-error" placeholder="What are you teaching?" maxLength={120} autoComplete="off" /><MicButton mic={mic} label="Say the topic" /></span>
          <button className="btn" disabled={!!making}>Make the lesson</button>
          <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="!absolute !-left-[9999px] !h-0 !min-h-0 !w-0 opacity-0" />
        </form>
        <FieldError id="topic-error">{error || mic.problem}</FieldError>
        <div className="mt-3.5 flex flex-wrap gap-2">
          {CHIPS.map((t) => <button key={t} type="button" className="chip" aria-pressed={topic === t} onClick={() => setTopic(topic === t ? "" : t)}>{t}</button>)}
        </div>
        <p className="mt-4 text-[15px] text-soft">No account needed. <Link href="/board?notes" className="inline-block py-2.5 text-ink underline underline-offset-4">Use my own notes</Link> or <button type="button" onClick={showTour} className="py-2.5 text-ink underline underline-offset-4">see how it works</button></p>
      </div>
      {!making && <Link href={`/explore/${model.id}`} className="hero-open btn-2 btn-small">Open the {model.name[0].toLowerCase().replace("dna", "DNA").replace("the ", "").replace("earth", "Earth")}<Icon name="fwd" /></Link>}
      {making && <div className="absolute inset-x-5 bottom-[max(9%,104px)]"><MakingText title={making} step={step} k={k} /></div>}
    </section>
  );
}

const TASKS: [string, IconName, string, string][] = [
  ["/board", "board", "Teach today", "A lesson for the board in a minute"], ["/plan", "plan", "Plan a chapter", "Every period, with dates"], ["/reading", "notes", "Check reading", "Who can read and count yet"],
  ["/explore", "cube", "Explore in 3D", "Hearts, atoms, planets"], ["/stuck", "help", "I'm stuck", "Hints first, then the answer"], ["/join", "join", "Join my class", "With the teacher's code"],
];
/** What people come to do, one tap away. */
export function Tasks() {
  return <ul className="tasks relative z-10 -mt-12 max-[960px]:-mt-6">{TASKS.map(([href, icon, name, text]) => <li key={href}><Link href={href} className="block h-full"><Icon name={icon} className="!h-8 !w-8 text-main" /><b className="mt-3 block text-[1.15rem] font-semibold tracking-tight max-[960px]:mt-0">{name}</b><span className="block text-[15px] leading-snug text-soft">{text}</span></Link></li>)}</ul>;
}

export function FirstModels() {
  return (
    <section className="py-20 md:py-28">
      <div className="flex flex-wrap items-end justify-between gap-4"><h2 className="!text-[clamp(1.9rem,3.6vw,3.1rem)]">Pick one up</h2><Link href="/explore" className="btn-2 btn-small">See all {MODELS.length}</Link></div>
      <div className="rail mt-8 pb-3">{MODELS.slice(0, 8).map((m) => <ModelCard key={m.id} model={m} className="come" />)}</div>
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
        <h2 className="!text-[clamp(1.9rem,3.6vw,3.1rem)]">Draw on it, together</h2>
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
      <h2 className="!text-[clamp(1.9rem,3.6vw,3.1rem)]">Each idea gets the picture that fits it</h2>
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
