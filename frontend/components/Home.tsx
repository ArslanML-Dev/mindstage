"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import GrainView from "./GrainView";
import { MakingText, useMaking } from "./GenerateProgress";
import { DrawPad } from "./DrawPad";
import SceneView from "./SceneView";
import { FIGURES, figureNamed, type FigureName } from "@/lib/figures";
import type { Frame } from "@/lib/grains";
import type { Stroke } from "@/lib/ink";
import { SAMPLES } from "@/lib/samples";
import { useMakeLesson } from "@/lib/useMakeLesson";

const TOPICS = ["Photosynthesis", "DNA", "Gravity", "Magnetism"];

/** The first screen: a topic turns into its drawing, and making a lesson happens right here. */
export function Hero() {
  const { making, error, make } = useMakeLesson(), { step, k } = useMaking(!!making);
  const [topic, setTopic] = useState(""), [turn, setTurn] = useState(0), [website, setWebsite] = useState("");
  const idle = !topic && !making;
  useEffect(() => {
    if (!idle || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => { if (window.scrollY < window.innerHeight * 0.6) setTurn((t) => (t + 1) % TOPICS.length); }, 6500);
    return () => clearInterval(id);
  }, [idle]);
  const chosen = TOPICS.includes(topic) ? topic : ""; // typing doesn't redraw at every letter
  const figure = useMemo(() => figureNamed(making || chosen || TOPICS[turn]), [making, chosen, turn]);
  const box = useCallback((w: number, h: number): Frame => {
    if (making) { const s = Math.min(w * 0.84, h * 0.6); return [(w - s) / 2, h * 0.1, s]; }
    if (w <= 860) { const s = Math.min(w * 0.86, window.innerHeight * 0.36); return [(w - s) / 2, 68, s]; }
    const s = Math.min(w * 0.47, h * 0.82);
    return [Math.min(w - s - w * 0.03, w / 2 + 620 - s), (h - s) / 2 + 20, s];
  }, [making]);

  return (
    <section className={`hero bleed ${making ? "is-making" : ""}`}>
      <GrainView figure={figure} live count={14000} size={0.95} box={box} clarity={making ? k * 0.8 : 1} speed={making ? 0.6 : 1.1} />
      <div className="hero-copy">
        <h1>Turn any topic into a lesson the whole class can see</h1>
        <p className="lead mt-5 !max-w-[520px]">MindStage writes it, draws every idea and checks who understood. Start with a topic or your own notes.</p>
        <form onSubmit={(e) => { e.preventDefault(); if (making) return; window.scrollTo({ top: 0 }); void make({ topic, website }); }} className="ask-row mt-7">
          <input value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic" placeholder="Type a topic" maxLength={120} autoComplete="off" />
          <button className="btn" disabled={!!making}>Make the lesson</button>
          <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="!absolute !-left-[9999px] !h-0 !min-h-0 !w-0 opacity-0" />
        </form>
        {error && <p className="mt-3 text-bad" role="alert">{error}</p>}
        <div className="mb-3 mt-3.5 flex flex-wrap gap-2">
          {TOPICS.map((t) => <button key={t} type="button" className="chip" aria-pressed={topic === t} onClick={() => setTopic(t)}>{t}</button>)}
        </div>
        <p className="text-[15px] text-soft">No account needed. <Link href="/board?notes" className="link inline-block py-2.5">Use my own notes</Link></p>
      </div>
      {making && <div className="absolute inset-x-5 bottom-[max(9%,104px)]"><MakingText title={making} step={step} k={k} /></div>}
    </section>
  );
}

/** The whole product in one gesture: drag, and dense notes become a picture. */
export function Focus() {
  const [k, setK] = useState(0.08);
  const word = (c: string, text: string) => <b style={{ "--c": `var(--t-${c})` } as React.CSSProperties}>{text}</b>;
  return (
    <section className="grid items-center gap-10 py-20 md:grid-cols-[1.15fr_1fr] md:gap-20 md:py-32">
      <GrainView figure={FIGURES.curve} clarity={k * 0.92 + 0.08} speed={6} start={0.08} count={5200} className="aspect-[1.12] w-full" />
      <div>
        <h2 className="!text-[clamp(1.9rem,3.6vw,3.1rem)]">Drag it into focus</h2>
        <p className="notes my-7" style={{ "--k": k } as React.CSSProperties}>
          Above a certain intensity the {word("haldi", "light")} ceases to be the limiting factor and the rate of photosynthesis is constrained instead by {word("jamun", "carbon dioxide concentration or temperature")},
          whereupon further increases in intensity produce no corresponding increase in rate.
        </p>
        <input type="range" min={0} max={100} value={k * 100} onChange={(e) => setK(Number(e.target.value) / 100)} aria-label="How clear" style={{ "--at": `${k * 100}%` } as React.CSSProperties} />
        <p className="flex justify-between gap-4 text-[15px] text-soft"><span>As written in the notes</span><span className="text-right">As the class sees it</span></p>
      </div>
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
      <div className="mb-8 mt-6 flex flex-wrap gap-2" role="group" aria-label="Kinds of picture">
        {SAMPLES.map((s, i) => <button key={s.name} type="button" className="chip" aria-pressed={i === at} onClick={() => setAt(i)}>{s.name}</button>)}
      </div>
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
