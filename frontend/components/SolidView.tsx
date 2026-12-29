"use client";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { say, SUBJECTS, type Model } from "@/lib/models";
import { Solid, type Spot, type V3 } from "@/lib/solid";

type Props = {
  model: Model; hi?: boolean; focus?: number; onFocus?: (part: number) => void; open?: number; lab?: number; clarity?: number; labels?: boolean;
  /** the only parts to name, and whether to hold still (under a drawing) */
  only?: number[]; still?: boolean;
  /** the middle of the model from -1 to 1, and how much of the shorter side it fills */
  shift?: V3; hold?: boolean; count?: number; className?: string; solid?: Ref<Solid | null>; children?: React.ReactNode;
};
export const paperOf = (m: Model) => ({ "--paper": m.paper ?? SUBJECTS[m.subject].paper, ...(m.night && { "--ink": "#eef1fb", "--soft": "#b9c3dc", "--line": "#3a4560", "--print": "#dfe5f7", "--title": "#ffd58a", "--lifted": "#ffffff1c", "--sky": "url(/planets/stars.webp) center / cover" }) }) as React.CSSProperties;
const GAP = 7;

/** A 3D model to turn with a finger or the mouse. Tap a part, or its name, to bring it forward. Without WebGL its picture is shown. */
export default function SolidView({ model, hi = false, focus = -1, onFocus, open = 0, lab = 0.5, clarity = 1, labels = false, only, still = false, shift, hold = false, count = 64000, className = "", solid, children }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), tags = useRef<(HTMLButtonElement | null)[]>([]), lines = useRef<(SVGGElement | null)[]>([]), side = useRef<{ id: string; left: boolean[]; y: number[]; grain: number[]; seen?: boolean }>({ id: "", left: [], y: [], grain: [] });
  const it = useRef<Solid | null>(null), [flat, setFlat] = useState(false), held = useRef(new Map<number, [number, number]>()), moved = useRef(0);
  const state = useRef({ labels, focus, id: model.id, only }); state.current = { labels, focus, id: model.id, only };
  useImperativeHandle(solid, () => it.current!, []);

  useEffect(() => {
    const small = window.innerWidth < 800, glide = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0.2;
    /** Names stand in two columns, as on a printed chart, each with a line to its part. A name changes sides only when its part has clearly crossed over, and goes while its part is out of sight. */
    const place = (spots: Spot[], settled: boolean) => {
      const s = state.current, at = side.current, W = box.current?.clientWidth ?? 0, H = box.current?.clientHeight ?? 0;
      const shown = spots.map((_, i) => i).filter((i) => settled && spots[i].on && tags.current[i] && s.labels && (!s.only || s.only.includes(i)) && (s.focus < 0 ? !small || s.only || i < 6 : s.focus === i));
      if (at.id !== s.id || at.left.length !== spots.length) {
        const byX = spots.map((_, i) => i).filter((i) => (s.only ? s.only.includes(i) : !small || i < 6)).sort((a, b) => spots[a].x - spots[b].x);
        side.current = { id: s.id, left: spots.map((_, i) => byX.indexOf(i) < byX.length / 2), y: spots.map((p) => p.y), grain: spots.map(() => -1) };
        return;
      }
      const xs = shown.map((i) => spots[i].x), middle = (Math.min(...xs) + Math.max(...xs)) / 2;
      for (const i of shown) {
        if (at.grain[i] === spots[i].grain) continue;
        if (at.grain[i] < 0) { at.y[i] = spots[i].y; if (at.seen) at.left[i] = spots[i].x < middle; }
        else if (Math.hypot(spots[i].x - Number(lines.current[i]?.lastElementChild?.getAttribute("cx")), spots[i].y - Number(lines.current[i]?.lastElementChild?.getAttribute("cy"))) > 24) lines.current[i]?.animate([{ opacity: 0 }, { opacity: 1 }], 250); // the pointer has moved to another bit of its part
      }
      if (settled) { at.grain = spots.map((p) => p.grain); at.seen = true; }
      if (s.focus < 0) {
        const cross = (i: number) => { at.left[i] = !at.left[i]; at.y[i] = spots[i].y; tags.current[i]!.animate([{ opacity: 0 }, { opacity: 1 }], 350); };
        const lefts = shown.filter((i) => at.left[i]).sort((a, b) => spots[b].x - spots[a].x), rights = shown.filter((i) => !at.left[i]).sort((a, b) => spots[a].x - spots[b].x), l = lefts[0], r = rights[0];
        if (Math.abs(lefts.length - rights.length) > 2) cross(lefts.length > rights.length ? l : r);
        else if (l !== undefined && r !== undefined && spots[l].x - spots[r].x > W * 0.14) { cross(l); cross(r); }
      }
      for (const left of [true, false]) {
        const column = shown.filter((i) => at.left[i] === left).sort((a, b) => spots[a].y - spots[b].y), tall = column.map((i) => tags.current[i]!.offsetHeight);
        const tops: number[] = [];
        column.forEach((i, n) => { tops[n] = Math.max(spots[i].y - tall[n] / 2, n ? tops[n - 1] + tall[n - 1] + GAP : 4); });
        for (let n = column.length - 1, floor = H - 4; n >= 0; n--) { tops[n] = Math.min(tops[n], floor - tall[n]); floor = tops[n] - GAP; }
        column.forEach((i, n) => {
          const el = tags.current[i]!, w = el.offsetWidth, y = (at.y[i] += (tops[n] - at.y[i]) * glide), x = left ? 4 : W - w - 4, line = lines.current[i]?.firstElementChild, dot = lines.current[i]?.lastElementChild, p = spots[i];
          el.dataset.side = left ? "left" : "right";
          el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
          line?.setAttribute("d", `M${(left ? x + w + 1 : x - 1).toFixed(1)} ${(y + tall[n] / 2).toFixed(1)}L${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
          dot?.setAttribute("cx", p.x.toFixed(1)); dot?.setAttribute("cy", p.y.toFixed(1));
        });
      }
      spots.forEach((_, i) => { const off = shown.includes(i) ? "0" : "1"; if (tags.current[i]) tags.current[i]!.dataset.off = off; if (lines.current[i]) lines.current[i]!.dataset.off = off; });
    };
    try {
      it.current = new Solid(canvas.current!, model, { count: small ? Math.min(count, 34000) : count, shift, paper: model.paper ?? SUBJECTS[model.subject].paper, onLabels: place });
    } catch { setFlat(true); }
    return () => { it.current?.destroy(); it.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- made once; the effects below change it

  useEffect(() => { const s = it.current; if (s) { s.show(model); s.paper = model.paper ?? SUBJECTS[model.subject].paper; } }, [model]);
  useEffect(() => { const s = it.current; if (!s) return; s.focus = focus; s.open = open; s.lab = lab; s.clarity = clarity; if (shift) s.shift = shift; if (still) s.spin = false; s.wake(); }, [focus, open, lab, clarity, shift, model, still]);
  useEffect(() => { // the wheel zooms only where the model has the page to itself; it needs a listener that may stop the page scrolling
    const el = box.current;
    if (!hold || !el) return;
    const wheel = (e: WheelEvent) => { const s = it.current; if (!s) return; e.preventDefault(); s.zoom = Math.max(0.7, Math.min(3, s.zoom * Math.exp(-e.deltaY * 0.0012))); s.wake(); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [hold]);

  const at = (e: React.PointerEvent) => { const r = box.current!.getBoundingClientRect(); const k = box.current!.offsetWidth / (r.width || 1); return [(e.clientX - r.left) * k, (e.clientY - r.top) * k] as [number, number]; }; // on a whiteboard sheet the model is drawn at one size and scaled
  function down(e: React.PointerEvent) { if ((e.target as HTMLElement).closest("a, button, input")) return; held.current.set(e.pointerId, at(e)); moved.current = 0; if (it.current) it.current.spin = false; if (hold || e.pointerType === "mouse") box.current?.setPointerCapture(e.pointerId); }
  function move(e: React.PointerEvent) {
    const was = held.current.get(e.pointerId), s = it.current;
    if (!was || !s) return;
    const now = at(e), dx = now[0] - was[0], dy = now[1] - was[1];
    if (held.current.size === 2) { // pinch
      const other = [...held.current].find(([id]) => id !== e.pointerId)![1], d = (p: [number, number]) => Math.hypot(p[0] - other[0], p[1] - other[1]);
      s.zoom = Math.max(0.7, Math.min(3, (s.zoom * d(now)) / Math.max(20, d(was)))); s.wake();
    } else s.turn(dx * 0.009, hold || e.pointerType === "mouse" ? dy * 0.007 : 0);
    moved.current += Math.abs(dx) + Math.abs(dy);
    held.current.set(e.pointerId, now);
  }
  function up(e: React.PointerEvent) {
    if (!held.current.delete(e.pointerId)) return;
    if (moved.current < 7 && onFocus && it.current && e.type === "pointerup") { const part = it.current.pick(...at(e)); onFocus(part === focus ? -1 : part); }
  }
  function keys(e: React.KeyboardEvent) {
    const by: Record<string, [number, number]> = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] }, d = by[e.key];
    if (!d || e.target !== e.currentTarget || !it.current) return;
    e.preventDefault(); e.stopPropagation(); it.current.spin = false; it.current.turn(...d);
  }
  return (
    <div ref={box} className={`solid ${className}`} style={hold ? { touchAction: "none" } : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      tabIndex={hold ? 0 : undefined} role={hold ? "group" : undefined} aria-label={hold ? `${say(model.name, hi)}. ${hi ? "तीर कुंजियों से घुमाएँ" : "Turn it with the arrow keys"}` : undefined} onKeyDown={hold ? keys : undefined}>
      <canvas ref={canvas} aria-hidden hidden={flat} />
      {flat && <img src={`/models/${model.id}.webp`} alt={say(model.name, hi)} className="absolute inset-0 h-full w-full object-contain" />}
      {labels && !flat && <svg aria-hidden>{model.parts.map((_, i) => <g key={`${model.id}${i}`} ref={(el) => { lines.current[i] = el; }} data-off="1"><path /><circle r="2.5" /></g>)}</svg>}
      {labels && !flat && model.parts.map((p, i) => (
        <button key={`${model.id}${i}`} type="button" ref={(el) => { tags.current[i] = el; }} data-off="1" className="tag" aria-pressed={focus === i} tabIndex={-1} onClick={() => onFocus?.(focus === i ? -1 : i)}>{say(p.name, hi)}</button>
      ))}
      {children}
    </div>
  );
}
