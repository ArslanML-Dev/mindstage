"use client";
import { useEffect, useRef, useState } from "react";

const TOPIC = "The water cycle";
const NOTES = [
  "Sun heats seas and lakes: water evaporates",
  "Vapour cools high up and condenses into clouds",
  "Droplets join and fall as rain, hail or snow",
  "Rivers and ground water carry it back to the sea",
];
const STEPS = ["Evaporation", "Condensation", "Precipitation", "Collection"];

const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** Progress of p through the window [a, b], as 0..1. */
const span = (p: number, a: number, b: number) => clamp((p - a) / (b - a));

/**
 * The homepage's scroll scene, in the spirit of a product page: the section is four screens tall and its
 * picture stays pinned while scrolling drives the story. A topic is typed, notes are chalked up, the idea is
 * drawn as a cycle, and then the camera pulls back to show it all on a classroom smartboard.
 */
export default function ScrollStage() {
  const root = useRef<HTMLElement>(null);
  const [p, setP] = useState(0);
  const [still, setStill] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setStill(true); setP(1); return; }
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = root.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setP(clamp(-r.top / (r.height - window.innerHeight)));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(frame); };
  }, []);

  const typed = TOPIC.slice(0, Math.round(span(p, 0.02, 0.2) * TOPIC.length));
  const notes = span(p, 0.22, 0.46) * NOTES.length;
  const ring = span(p, 0.48, 0.7);
  const pull = span(p, 0.74, 0.96);
  const caption = p < 0.21 ? ["1", "Name a topic.", "Or bring your own notes, a PDF, or a photo of the notebook."]
    : p < 0.47 ? ["2", "The notes write themselves.", "Accurate, syllabus-level points, built up on the board as you teach."]
    : p < 0.72 ? ["3", "Every idea gets a picture.", "Cycles, comparisons, timelines, flowcharts, charts and live sliders."]
    : ["4", "Then the whole room watches.", "Full screen on the smartboard. No phones, no codes, no sign-ups."];

  const R = 92, C = 120, circ = 2 * Math.PI * R;

  return (
    <section ref={root} className={still ? "" : "h-[420vh]"} aria-label="How a lesson is built, as you scroll">
      <div className={`${still ? "" : "sticky top-16 h-[calc(100vh-4rem)]"} flex flex-col items-center justify-center gap-8 overflow-hidden`}>
        <div className="text-center" aria-live="polite">
          <p className="eyebrow text-spot">Act {caption[0]}</p>
          <h2 key={caption[1]} className="scene-in mt-3 font-display text-4xl sm:text-6xl">{caption[1]}</h2>
          <p className="mx-auto mt-3 max-w-lg text-mist">{caption[2]}</p>
        </div>

        {/* the classroom: walls and the back of students' heads fade in as the camera pulls back */}
        <div className="relative w-full max-w-5xl" style={{ transform: `scale(${1.12 - pull * 0.32})`, transformOrigin: "50% 35%" }}>
          <div className="absolute -inset-x-[30%] -inset-y-[18%] rounded-[3rem] bg-[radial-gradient(ellipse_at_50%_20%,#2a1a1d,#110a0b_70%)]"
            style={{ opacity: pull }} aria-hidden />
          <div className="relative rounded-[1.6rem] border-[10px] p-0 transition-colors"
            style={{ borderColor: `rgb(59 35 40 / ${0.4 + pull * 0.6})`, boxShadow: `0 40px 120px -40px rgb(242 181 68 / ${0.2 + pull * 0.3})` }}>
            <div className="grid min-h-[340px] gap-6 rounded-xl bg-ink p-6 sm:grid-cols-[1.1fr_1fr] sm:p-8">
              <div>
                <p className="font-mono text-xs tracking-[0.25em] text-mist">TODAY</p>
                <p className="mt-2 min-h-[1.3em] font-display text-3xl sm:text-4xl">
                  {typed}<span className={`text-spot ${typed.length < TOPIC.length ? "animate-pulse" : "opacity-0"}`}>|</span>
                </p>
                <div className="chalkboard mt-5 rounded-2xl p-4">
                  <ol className="space-y-2 text-[15px]">
                    {NOTES.map((n, i) => {
                      const shown = clamp(notes - i);
                      return (
                        <li key={n} className="chalk" style={{ clipPath: `inset(0 ${100 - shown * 100}% 0 0)` }}>
                          <span className="mr-2 font-mono text-spot">{i + 1}.</span>{n}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>
              <svg viewBox="-80 -10 400 260" className="mx-auto w-full max-w-[420px]" role="img"
                aria-label="A cycle diagram: evaporation, condensation, precipitation, collection">
                <circle cx={C} cy={C} r={R} fill="none" stroke="#3b2328" strokeWidth="2" />
                <circle cx={C} cy={C} r={R} fill="none" stroke="#f2b544" strokeWidth="3" strokeLinecap="round"
                  strokeDasharray={circ} strokeDashoffset={circ * (1 - ring)} transform={`rotate(-90 ${C} ${C})`} />
                {STEPS.map((s, i) => {
                  const a = (i / STEPS.length) * Math.PI * 2 - Math.PI / 2;
                  const x = C + R * Math.cos(a), y = C + R * Math.sin(a);
                  const on = ring * STEPS.length > i;
                  return (
                    <g key={s} style={{ opacity: on ? 1 : 0.15, transition: "opacity 400ms" }}>
                      <circle cx={x} cy={y} r="15" fill={on ? "#f2b544" : "#1d1114"} stroke="#f2b544" strokeWidth="2" />
                      <text x={x} y={y + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#110a0b">{i + 1}</text>
                      <text x={Math.abs(x - C) < 1 ? x : x + (x > C ? 22 : -22)} y={Math.abs(x - C) < 1 ? y + (y > C ? 34 : -24) : y + 4}
                        textAnchor={Math.abs(x - C) < 1 ? "middle" : x > C ? "start" : "end"} fontSize="12" fill="#f6eddc">{s}</text>
                    </g>
                  );
                })}
                <text x={C} y={C + 6} textAnchor="middle" fontSize="18" fill="#f2b544" fontStyle="italic"
                  fontFamily="var(--font-fraunces)" style={{ opacity: ring }}>water</text>
              </svg>
            </div>
          </div>
          <div className="pointer-events-none mt-6 flex justify-center gap-6 sm:gap-10" style={{ opacity: pull, transform: `translateY(${(1 - pull) * 40}px)` }} aria-hidden>
            {Array.from({ length: 7 }, (_, i) => (
              <span key={i} className="block h-14 w-12 rounded-t-full bg-[#1d1114] sm:h-20 sm:w-16"
                style={{ transform: `translateY(${(i % 2) * 10}px)` }} />
            ))}
          </div>
        </div>

        {!still && (
          <div className="h-1 w-40 overflow-hidden rounded-full bg-line" aria-hidden>
            <div className="h-full bg-spot" style={{ width: `${p * 100}%` }} />
          </div>
        )}
      </div>
    </section>
  );
}

/** Reveal-on-scroll for any element with data-reveal: it rises into place the first time it enters view. */
export function RevealOnScroll() {
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>("[data-reveal]");
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("revealed"); io.unobserve(e.target); }
    }), { threshold: 0.18 });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
