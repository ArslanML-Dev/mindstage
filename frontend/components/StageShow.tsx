"use client";
import { useEffect, useState } from "react";

/**
 * The homepage explainer: a small stage that performs what MindStage does in three acts.
 * Plays by itself, pauses while you hover or focus it, and lets you pick an act. With reduced motion it waits for a click.
 */
const ACTS = [
  { name: "Act I", title: "The script", line: "Notes go in. Gemini writes the scenes, the visuals and the quiz, and every line is checked against a schema." },
  { name: "Act II", title: "The performance", line: "The teacher presses Next. Every phone in the room changes scene at once, and answers rise as bars." },
  { name: "Act III", title: "The encore", line: "After class it keeps going: the lesson replays as a narrated story, and missed questions come back to revise." },
];
const ACT_MS = 5200;

export default function StageShow() {
  const [act, setAct] = useState(0);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);

  useEffect(() => setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  useEffect(() => {
    if (paused || still) return;
    const t = setTimeout(() => setAct((a) => (a + 1) % ACTS.length), ACT_MS);
    return () => clearTimeout(t);
  }, [act, paused, still]);

  return (
    <figure className="relative" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} aria-label="How MindStage works, in three acts">
      {/* proscenium */}
      <div className="relative overflow-hidden rounded-t-[2.5rem] border-x-8 border-t-8 border-[#3a1a20] bg-[#0b0607] shadow-[0_40px_90px_-30px_rgb(242_181_68/0.35)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-6 bg-[repeating-linear-gradient(90deg,#7d1324_0_22px,#a3192f_22px_44px)] [mask:radial-gradient(14px_10px_at_50%_0,#000_98%,#0000)_0_0/44px_14px_repeat-x,linear-gradient(#000,#000)_0_0/100%_8px_no-repeat]" aria-hidden />
        <div className="curtain-l" aria-hidden /><div className="curtain-r" aria-hidden />
        <div className="spotlight pointer-events-none absolute left-1/2 top-[-30%] h-[140%] w-[70%] -translate-x-1/2" aria-hidden />
        <div className="relative h-[330px] sm:h-[360px]" aria-live="polite">
          <div key={act} className="absolute inset-0 p-6 sm:p-8">
            {act === 0 && <ScriptAct />}
            {act === 1 && <PerformanceAct />}
            {act === 2 && <EncoreAct />}
          </div>
        </div>
        <div className="h-3 bg-[linear-gradient(#4a2a20,#2a1712)]" aria-hidden />
      </div>
      <figcaption className="mt-4 grid gap-3 sm:grid-cols-[auto_1fr] sm:items-start">
        <div role="tablist" aria-label="Acts" className="flex gap-1.5">
          {ACTS.map((a, i) => (
            <button key={a.name} role="tab" aria-selected={act === i} onClick={() => setAct(i)}
              className={`press rounded-full border px-3 py-1 font-mono text-xs ${act === i ? "border-spot bg-spot text-ink" : "border-line text-mist hover:border-spot"}`}>
              {a.name}
            </button>
          ))}
        </div>
        <p key={act} className="fade-up text-sm leading-relaxed text-mist">
          <b className="font-display text-base italic text-paper">{ACTS[act].title}.</b> {ACTS[act].line}
        </p>
      </figcaption>
      <div className="mt-2 h-0.5 overflow-hidden rounded bg-line" aria-hidden>
        {!still && <div key={`${act}-${paused}`} className="h-full bg-spot"
          style={{ animation: paused ? "none" : `fill-bar ${ACT_MS}ms linear both`, width: paused ? "0%" : undefined }} />}
      </div>
    </figure>
  );
}

const d = (i: number) => ({ "--i": i } as React.CSSProperties);

function ScriptAct() {
  return (
    <div className="grid h-full grid-cols-[0.9fr_1.3fr] items-center gap-3 sm:grid-cols-[1fr_auto_1.3fr] sm:gap-4">
      <div className="fade-up playbill rotate-[-3deg] rounded-md p-4 font-mono text-[10px] leading-relaxed shadow-xl" style={d(0)}>
        <p className="font-display text-sm italic">Photosynthesis — notes</p>
        {[90, 75, 95, 60, 85, 70].map((w, i) => <div key={i} className="mt-1.5 h-1.5 rounded bg-[#24161a]/25" style={{ width: `${w}%` }} />)}
      </div>
      <div className="fade-up hidden text-center font-mono text-[10px] text-spot sm:block" style={d(2)}>
        <div className="text-2xl">✦</div>Gemini<br />directs
      </div>
      <div className="grid grid-cols-2 gap-2">
        {["The leaf kitchen", "Sunlight in", "Sugar out", "Checkpoint"].map((t, i) => (
          <div key={t} className="fade-up min-w-0 rounded-lg border border-line bg-panel p-2 sm:p-2.5" style={d(4 + i * 2)}>
            <p className="font-mono text-[8px] text-spot sm:text-[9px]">SCENE {i + 1}</p>
            <p className="mt-1 font-display text-xs leading-tight sm:text-sm">{t}</p>
            <div className="mt-2 h-6 rounded bg-line/60" />
          </div>
        ))}
      </div>
    </div>
  );
}

function PerformanceAct() {
  return (
    <div className="flex h-full items-end justify-between gap-4">
      <div className="fade-up w-[52%] rounded-lg border border-line bg-panel p-3 sm:w-[44%]" style={d(0)}>
        <p className="font-mono text-[9px] text-mist">TEACHER · CLASS K7Q2PX</p>
        <p className="mt-1 font-display text-lg">Sunlight in</p>
        <svg viewBox="0 0 200 70" className="mt-2 w-full" aria-hidden>
          {[22, 58, 12, 30].map((h, i) => (
            <rect key={i} x={10 + i * 48} y={70 - h} width="34" height={h} rx="4" fill={i === 1 ? "#f2b544" : "#4a2a30"}
              className="grow-y" style={d(6 + i)} />
          ))}
        </svg>
        <div className="mt-2 flex items-center justify-between">
          <span className="rounded-full bg-warn/15 px-2 py-0.5 font-mono text-[9px] text-warn">2 lost</span>
          <span className="pop rounded-full bg-spot px-3 py-1 text-xs font-semibold text-ink" style={{ animationDelay: "600ms" }}>Next ▸</span>
        </div>
      </div>
      <div className="flex items-end gap-2.5">
        {["Aman", "Riya", "Kabir"].map((n, i) => (
          <div key={n} className={`fade-up w-16 rounded-xl border-2 border-line bg-ink p-1.5 sm:w-20 ${i === 2 ? "hidden sm:block" : ""}`} style={d(3 + i)}>
            <div className="rounded-md bg-panel p-1.5">
              <p className="font-mono text-[8px] text-spot">SCENE 2/4</p>
              <p className="mt-0.5 font-display text-[11px] leading-tight">Sunlight in</p>
              <div className="mt-1 h-5 rounded bg-line/70" />
            </div>
            <p className="mt-1 text-center font-mono text-[8px] text-mist">{n}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function EncoreAct() {
  return (
    <div className="grid h-full grid-cols-2 items-center gap-5">
      <div className="relative h-40">
        {["Which pigment catches light?", "Where does O₂ leave?", "What limits the rate?"].map((q, i) => (
          <div key={q} className="fade-up absolute inset-x-0 rounded-lg border border-line bg-panel p-3 shadow-xl"
            style={{ ...d(i * 2), top: `${i * 26}px`, transform: `rotate(${(i - 1) * 3}deg)` }}>
            <p className="font-mono text-[8px] text-spot sm:text-[9px]">BACK IN {[1, 3, 7][i]} DAY{i ? "S" : ""}</p>
            <p className="mt-1 font-display text-sm">{q}</p>
          </div>
        ))}
      </div>
      <div className="fade-up rounded-lg border border-line bg-panel p-3" style={d(5)}>
        <p className="font-mono text-[8px] text-spot sm:text-[9px]">▶ STORY · EN / हिंदी</p>
        <div className="mt-3 flex h-12 items-center gap-[3px]" aria-hidden>
          {Array.from({ length: 28 }, (_, i) => (
            <span key={i} className="w-1 rounded-full bg-spot/80" style={{ height: `${20 + ((i * 37) % 70)}%`, animation: `wave 1.1s ${i * 45}ms ease-in-out infinite alternate` }} />
          ))}
        </div>
        <p className="mt-2 text-xs italic text-mist">“Every green leaf is a tiny kitchen…”</p>
      </div>
    </div>
  );
}
