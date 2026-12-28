"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import FieldError from "./FieldError";
import { MakingText, useMaking } from "./GenerateProgress";
import Icon from "./Icon";
import MicButton from "./MicButton";
import SolidView, { skyOf } from "./SolidView";
import { showTour } from "./Tour";
import { useListen } from "@/lib/listen";
import { modelById, modelFor } from "@/lib/models";
import { lightOf, onScreen, Room, SEATS, SHAPES, shapeFor, type Mix, type ShapeName } from "@/lib/room";
import type { Solid, V3 } from "@/lib/solid";
import { useMakeLesson } from "@/lib/useMakeLesson";

const TURNS = ["heart", "cell", "earth", "dna"].map((id) => modelById(id)!);
const CHIPS = ["Photosynthesis", "The human heart", "How a volcano erupts", "Magnetism"];

/** The light in the room at each part of the day, and how sharp the lesson is then. */
const EMPTY: Mix = { morning: 1.15, idea: 0, evening: 0, night: 0, desk: 0 };
const DAY: { mix: Mix; clarity: number; open: number; zoom: number; size: number }[] = [
  { mix: { morning: 0.16, idea: 0.95, evening: 0, night: 0.1, desk: 0 }, clarity: 1, open: 0, zoom: 1, size: 0.58 },
  { mix: { morning: 0.03, idea: 1.05, evening: 0, night: 0.05, desk: 0 }, clarity: 1, open: 1, zoom: 1.24, size: 0.68 },
  { mix: { morning: 0.1, idea: 0.3, evening: 0, night: 0.25, desk: 0 }, clarity: 0.7, open: 0, zoom: 1, size: 0.58 },
  { mix: { morning: 0, idea: 0, evening: 1.7, night: 0, desk: 0 }, clarity: 0.02, open: 0, zoom: 1.06, size: 0.7 },
  { mix: { morning: 0, idea: 0, evening: 0, night: 0.42, desk: 1.25 }, clarity: 0, open: 0, zoom: 1.1, size: 0.6 },
];
const LOST = new Set([2, 5, 8, 9, 13, 14, 19]); // a sample class: 13 of 20 got it

const blend = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (x: number) => { const k = Math.max(0, Math.min(1, (x - 0.2) / 0.6)); return k * k * (3 - 2 * k); };

/** One lesson, from the empty room in the morning to the last lamp at night. Scrolling moves the day; the first screen is where a lesson starts. */
export default function ClassDay() {
  const { making, error, make } = useMakeLesson(), { step, k } = useMaking(!!making);
  const [topic, setTopic] = useState(""), [turn, setTurn] = useState(0), [website, setWebsite] = useState(""), [focus, setFocus] = useState(-1), [held, setHeld] = useState(false);
  const [part, setPart] = useState(0), [lit, setLit] = useState(false), [screen, setScreen] = useState<[number, number]>([0, 0]);
  const mic = useListen(setTopic), model = modelFor(making || topic) ?? TURNS[turn];
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), words = useRef<HTMLDivElement>(null), room = useRef<Room | null>(null), solid = useRef<Solid | null>(null);
  const tint = useMemo(() => lightOf(model.parts.map((p) => p.colour)), [model]);
  const state = useRef({ tint, lit, making: !!making, k }); state.current = { tint, lit, making: !!making, k };

  /** Set the light, the camera and the lesson's place for where the page is scrolled to. */
  const look = useRef(() => {});
  look.current = () => {
    const box = stage.current, now = state.current;
    if (!box || !words.current) return;
    const w = box.clientWidth, h = box.clientHeight, tops = [...words.current.children].map((c) => (c as HTMLElement).getBoundingClientRect().top);
    let i = tops.findLastIndex((t) => t <= 1); if (i < 0) i = 0;
    const next = Math.min(DAY.length - 1, i + 1), far = next > i ? smooth(-tops[i] / (tops[next] - tops[i])) : 0, a = DAY[i], b = DAY[next];
    const mix = Object.fromEntries((Object.keys(EMPTY) as (keyof Mix)[]).map((m) => [m, now.lit ? blend(a.mix[m], b.mix[m], far) : EMPTY[m]])) as Mix;
    if (now.making) Object.assign(mix, { morning: 0.04, idea: 0.25 + now.k * 0.8, evening: 0, night: 0.06, desk: 0 });
    const zoom = blend(a.zoom, b.zoom, far), name = shapeFor(w, h), [x, y] = onScreen(SHAPES[name].model, name, w, h, zoom), tall = name === "tall";
    room.current?.aim({ mix, tint: now.tint, zoom });
    if (solid.current) {
      const size = blend(a.size, b.size, far), form = tall ? (i ? 0 : 1 - far) : 0; // on a phone the lesson makes room for the form under it
      solid.current.shift = [x * 2 - 1, 1 - (tall ? Math.min(y, 0.3 - 0.07 * form) : y) * 2, tall ? size * (1.16 - 0.3 * form) : size] as V3;
      solid.current.wake();
    }
    setPart(far > 0.5 ? next : i);
  };

  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches, box = stage.current!;
    const size = () => { setScreen([box.clientWidth, box.clientHeight]); look.current(); };
    try { room.current = new Room(canvas.current!, { mix: still ? DAY[0].mix : EMPTY, tint: state.current.tint, zoom: 1 }, still); } catch { /* no WebGL: the still picture stays */ }
    // The room is seen empty for a moment. Then the lesson arrives.
    const arrive = setTimeout(() => setLit(true), still ? 0 : 1100);
    const scroll = () => look.current();
    addEventListener("scroll", scroll, { passive: true });
    const sizes = new ResizeObserver(size); sizes.observe(box);
    return () => { clearTimeout(arrive); removeEventListener("scroll", scroll); sizes.disconnect(); room.current?.destroy(); room.current = null; };
  }, []);
  useEffect(() => look.current(), [lit, tint, making, k, screen]);
  useEffect(() => {
    if (topic || making || held || part || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => { if (!document.hidden) setTurn((t) => (t + 1) % TURNS.length); }, 9000);
    return () => clearInterval(id);
  }, [topic, making, held, part]);
  useEffect(() => setFocus(-1), [model]);

  const shape: ShapeName = shapeFor(screen[0] || 1, screen[1] || 1), day = DAY[part], wide = screen[0] > 960;
  return (
    <section className={`lesson-day night bleed ${making ? "is-making" : ""}`} style={skyOf(model)} data-part={part}>
      <div ref={stage} className="day-stage">
        <picture>
          <source media="(max-aspect-ratio: 95/100)" srcSet="/room/tall-still.webp" />
          {/* eslint-disable-next-line @next/next/no-img-element -- the first paint, and all there is without WebGL */}
          <img src="/room/wide-still.webp" alt="" fetchPriority="high" />
        </picture>
        <canvas ref={canvas} aria-hidden />
        <SolidView model={model} solid={solid} count={52000} clarity={making ? 0.12 + k * 0.7 : lit ? day.clarity : 0} open={part === 1 && model.cutFrom ? 1 : 0} labels={!making && lit && wide && part === 1} focus={focus}
          onFocus={(p) => { setFocus(p); setHeld(true); }} className={`day-lesson ${lit && part < 3 ? "is-here" : ""}`} />
        <div className="day-seats" data-on={part === 2 && !making ? "" : undefined} aria-hidden>
          {screen[0] > 0 && SEATS[shape].map((s, i) => { const [x, y] = onScreen(s, shape, ...screen); return x > 0 && x < 1 && <i key={i} className={LOST.has(i) ? "is-lost" : ""} style={{ left: `${x * 100}%`, top: `${y * 100}%`, "--s": s[2], transitionDelay: `${i * 25}ms` } as React.CSSProperties} />; })}
        </div>
        <div className="day-shade" />
        {making && <div className="day-making"><MakingText title={making} step={step} k={k} /></div>}
      </div>

      <div ref={words} className="day-words" inert={!!making}>
        <div className="day-part">
          <div>
            <h1>Name a topic and the room comes alive</h1>
            <p className="lead">MindStage draws the lesson for your class, and shows you who understood it.</p>
            <form onSubmit={(e) => { e.preventDefault(); if (making) return; window.scrollTo({ top: 0 }); void make({ topic, website }); }} className="ask-row on-night mt-6">
              <span className="flex min-w-0 flex-1"><input value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic" aria-invalid={!!error} aria-describedby="topic-error" placeholder="What are you teaching?" maxLength={120} autoComplete="off" /><MicButton mic={mic} label="Say the topic" /></span>
              <button className="btn" disabled={!!making}>Make the lesson</button>
              <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="!absolute !-left-[9999px] !h-0 !min-h-0 !w-0 opacity-0" />
            </form>
            <FieldError id="topic-error">{error || mic.problem}</FieldError>
            <div className="day-chips mt-3.5 flex flex-wrap gap-2">
              {CHIPS.map((t) => <button key={t} type="button" className="chip" aria-pressed={topic === t} onClick={() => setTopic(topic === t ? "" : t)}>{t}</button>)}
            </div>
            <p className="mt-3 text-[15px] text-soft"><span className="max-sm:hidden">No account needed. </span><Link href="/board?notes" className="inline-block py-2.5 text-ink underline underline-offset-4">Use my own notes</Link> or <button type="button" onClick={showTour} className="py-2.5 text-ink underline underline-offset-4">see how it works</button></p>
          </div>
        </div>
        <div className="day-part">
          <div>
            <h2>Everyone can look inside it</h2>
            <p>Hearts, planets and atoms open up in front of the class. Turn one with a finger, or tap a part to bring it forward.</p>
            <Link href={`/explore/${model.id}`} className="btn-2">Open the {model.name[0].toLowerCase().replace("dna", "DNA").replace("the ", "").replace("earth", "Earth")}<Icon name="fwd" /></Link>
          </div>
        </div>
        <div className="day-part">
          <div>
            <h2>Someone in the third row is lost, and you know</h2>
            <p>Each light is a student. Thirteen have it. Seven tapped “I&apos;m lost”, so the picture blurs and the lesson waits for them.</p>
            <p className="text-soft">This is a sample class.</p>
            <Link href="/teach/overview?sample" className="btn-2">See a class report</Link>
          </div>
        </div>
        <div className="day-part">
          <div>
            <h2>The bell goes. The lesson stays.</h2>
            <p>The pictures, what you drew on them and a one-page handout stay with the class, for anyone who missed it or wants to hear it again.</p>
            <Link href="/join" className="btn-2">Join a class</Link>
          </div>
        </div>
        <div className="day-part">
          <div>
            <h2>At night, the last lamp on is someone getting it</h2>
            <p>What a student missed comes back as a few questions after 1, 3, 7 and 16 days, until they can answer from memory.</p>
            <Link href="/me?sample" className="btn-2">See a student&apos;s progress</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
