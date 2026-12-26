"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import GrainView from "./GrainView";
import Icon from "./Icon";
import type { Figure } from "@/lib/grains";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** A countdown for the whole room. It keeps running when the panel that started it is closed. */
export function useTimer() {
  const [total, setTotal] = useState(0), [left, setLeft] = useState(0), ends = useRef(0), sound = useRef<AudioContext | null>(null);
  useEffect(() => {
    if (!total) return;
    const id = setInterval(() => {
      const s = Math.max(0, Math.ceil((ends.current - Date.now()) / 1000));
      setLeft(s);
      if (s > 0) return;
      clearInterval(id);
      const a = sound.current;
      if (a) [523, 659, 784].forEach((hz, i) => { // three soft rising notes
        const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * 0.22;
        o.frequency.value = hz;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
        o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.75);
      });
    }, 250);
    return () => clearInterval(id);
  }, [total]);
  return { total, left,
    start: (minutes: number) => {
      try { sound.current ??= new AudioContext(); void sound.current.resume(); } catch { /* no sound on this machine */ }
      ends.current = Date.now() + minutes * 60_000 + 200; // the first number shown is the whole time
      setTotal(0); setLeft(minutes * 60); setTimeout(() => setTotal(minutes * 60));
    },
    stop: () => { setTotal(0); setLeft(0); } };
}
type Timer = ReturnType<typeof useTimer>;

const SAND: Figure = { id: "sand", h: 34, parts: [{ name: "Time left", colour: "mor", draw: (c) => { c.beginPath(); c.roundRect(1, 1, 98, 32, 9); c.fill(); } }] };

/** The countdown on the board: grains drop out of the bar as the time goes. */
export function TimerChip({ timer }: { timer: Timer }) {
  if (!timer.total) return null;
  const over = timer.left === 0;
  return (
    <div className="rise absolute left-1/2 top-16 z-20 flex -translate-x-1/2 items-center gap-3 rounded-[18px] border-[1.5px] border-line bg-page py-2 pl-4 pr-2" role="timer">
      {!over && <GrainView figure={SAND} start={1} count={1500} limit={(timer.left / timer.total) * 98 + 1} className="h-[clamp(34px,3.4vw,68px)] w-[clamp(100px,10vw,200px)]" />}
      <b className="text-[clamp(1.6rem,2.8vw,3.4rem)] leading-none tabular-nums" aria-live={over ? "assertive" : "off"}>{over ? "Time's up" : clock(timer.left)}</b>
      <button type="button" onClick={timer.stop} aria-label="Stop the timer" className="icon-btn"><Icon name="close" /></button>
    </div>
  );
}

/** A name or a number written in grains, as large as it fits. */
const written = (text: string): Figure => ({ id: `name/${text}`, h: 40, parts: [{ name: text, colour: "rani", draw: (c) => {
  c.textAlign = "center"; c.textBaseline = "middle";
  c.font = "700 30px sans-serif";
  c.font = `700 ${Math.min(34, (30 * 92) / c.measureText(text).width)}px sans-serif`;
  c.fillText(text, 50, 21);
} }] });

/** Everyone in random groups of about `size`. Nobody is left alone: the extra students join a group each. */
export function inGroups(all: string[], size: number): string[][] {
  const mixed = [...all];
  for (let i = mixed.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [mixed[i], mixed[j]] = [mixed[j], mixed[i]]; }
  const count = Math.max(1, Math.floor(mixed.length / size)), groups = Array.from({ length: count }, () => [] as string[]);
  mixed.forEach((name, i) => groups[i % count].push(name));
  return groups;
}

/** Timer, groups and a fair pick: nobody is asked twice until everyone has had a turn. */
export default function RoomTools({ timer, students }: { timer: Timer; students: string[] }) {
  const [size, setSize] = useState(40), [asked, setAsked] = useState<string[]>([]), [who, setWho] = useState(""), [groups, setGroups] = useState<string[][]>([]);
  useEffect(() => { try { setSize(Number(localStorage.getItem("mindstage-class-size")) || 40); } catch { /* storage blocked */ } }, []);
  const byName = students.length > 0, all = useMemo(() => (byName ? [...new Set(students)] : Array.from({ length: size }, (_, i) => String(i + 1))), [students, byName, size]);
  const waiting = all.filter((s) => !asked.includes(s)), figure = useMemo(() => written(who), [who]);
  function pick() {
    const from = waiting.length ? waiting : all, others = from.length > 1 ? from.filter((s) => s !== who) : from, next = others[Math.floor(Math.random() * others.length)];
    setAsked(waiting.length ? [...asked, next] : [next]);
    setWho(next);
  }
  return (
    <>
      <h3 className="!text-[1.45rem]">Pick someone</h3>
      <div aria-live="polite" className="mt-2">{who && <GrainView key={who} figure={figure} count={5200} speed={0.8} label={who} className="aspect-[100/40] w-full" />}</div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" onClick={pick} className="btn">{who ? "Pick another" : "Pick"}</button>
        {byName ? <p className="text-soft">From {all.length} who joined</p> : (
          <label className="flex items-center gap-2 text-soft">Roll numbers 1 to
            <input type="number" min={1} max={200} value={size || ""} onChange={(e) => { const n = Math.min(200, Math.max(0, Number(e.target.value))); setSize(n); setAsked([]); try { localStorage.setItem("mindstage-class-size", String(n)); } catch { /* not kept */ } }} className="field !min-h-11 !w-20 !py-1 text-ink" />
          </label>
        )}
      </div>
      {who && <p className="mt-2 text-[15px] text-soft">{all.filter((s) => !asked.includes(s)).length} still to be asked</p>}
      <h3 className="mt-7 border-t border-line pt-5 !text-[1.45rem]">Make groups</h3>
      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Students in a group">
        {[2, 3, 4, 5, 6].map((n) => <button key={n} type="button" onClick={() => setGroups(inGroups(all, n))} className="chip">{n === 2 ? "Pairs" : `${n}s`}</button>)}
      </div>
      {groups.length > 0 && <ol className="mt-4 grid grid-cols-2 gap-x-6" aria-live="polite">{groups.map((g, i) => <li key={i} className="flex gap-3 border-t border-line py-2.5"><b className="text-soft tabular-nums">{i + 1}</b><span className="min-w-0 break-words font-semibold">{g.join(", ")}</span></li>)}</ol>}
      <h3 className="mt-7 border-t border-line pt-5 !text-[1.45rem]">Timer</h3>
      <div className="mt-3 flex flex-wrap gap-2">
        {[1, 2, 5, 10].map((m) => <button key={m} type="button" onClick={() => timer.start(m)} aria-pressed={timer.total === m * 60} className="chip">{m} min</button>)}
      </div>
    </>
  );
}
