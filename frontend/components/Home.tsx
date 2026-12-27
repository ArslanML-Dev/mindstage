"use client";
import Link from "next/link";
import { useState } from "react";
import { DrawPad } from "./DrawPad";
import SceneView from "./SceneView";
import Icon, { type IconName } from "./Icon";
import Glide from "./Glide";
import ModelCard from "./ModelCard";
import { MODELS } from "@/lib/models";
import type { Stroke } from "@/lib/ink";
import { SAMPLES } from "@/lib/samples";

const TASKS: [string, IconName, string, string][] = [
  ["/board", "board", "Teach today", "A lesson for the board in a minute"], ["/plan", "plan", "Plan a chapter", "Every period, with dates"], ["/reading", "notes", "Check reading", "Who can read and count yet"],
  ["/explore", "cube", "Explore in 3D", "Hearts, atoms, planets"], ["/stuck", "help", "I'm stuck", "Hints first, then the answer"], ["/join", "join", "Join my class", "With the teacher's code"],
];
/** What people come to do, one tap away. */
export function Tasks() {
  return <ul className="tasks">{TASKS.map(([href, icon, name, text]) => <li key={href}><Link href={href} className="block h-full"><Icon name={icon} className="!h-8 !w-8 text-main" /><b className="mt-3 block text-[1.15rem] font-semibold tracking-tight max-[960px]:mt-0">{name}</b><span className="block text-[15px] leading-snug text-soft">{text}</span></Link></li>)}</ul>;
}

export function FirstModels() {
  return (
    <section className="py-20 md:py-28">
      <div className="flex flex-wrap items-end justify-between gap-4"><h2>Pick one up</h2><Link href="/explore" className="btn-2 btn-small">See all {MODELS.length}</Link></div>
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
        <h2>Draw on it, together</h2>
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
      <h2>Each idea gets the picture that fits it</h2>
      <Glide className="mb-8 mt-6 flex flex-wrap gap-2" role="group" aria-label="Kinds of picture">
        {SAMPLES.map((s, i) => <button key={s.name} type="button" className="chip" aria-pressed={i === at} onClick={() => setAt(i)}>{s.name}</button>)}
      </Glide>
      <div className="md:min-h-[560px]"><SceneView scene={SAMPLES[at].scene} /></div>
    </section>
  );
}
