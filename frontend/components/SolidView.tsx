"use client";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { say, SUBJECTS, type Model } from "@/lib/models";
import { Solid, type V3 } from "@/lib/solid";

type Props = {
  model: Model; hi?: boolean; focus?: number; onFocus?: (part: number) => void; open?: number; lab?: number; clarity?: number; labels?: boolean;
  /** the middle of the model from -1 to 1, and how much of the shorter side it fills */
  shift?: V3; hold?: boolean; count?: number; className?: string; solid?: Ref<Solid | null>; children?: React.ReactNode;
};
export const skyOf = (m: Model) => ({ "--sky": SUBJECTS[m.subject].sky, "--glow": SUBJECTS[m.subject].glow }) as React.CSSProperties;

/** A 3D model to turn with a finger or the mouse. Tap a part, or its name, to bring it forward. Without WebGL its picture is shown. */
export default function SolidView({ model, hi = false, focus = -1, onFocus, open = 0, lab = 0.5, clarity = 1, labels = false, shift, hold = false, count = 64000, className = "", solid, children }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), tags = useRef<(HTMLButtonElement | null)[]>([]);
  const it = useRef<Solid | null>(null), [flat, setFlat] = useState(false), held = useRef(new Map<number, [number, number]>()), moved = useRef(0);
  const state = useRef({ labels, focus }); state.current = { labels, focus };
  useImperativeHandle(solid, () => it.current!); // kept fresh: the model is made after the first draw

  useEffect(() => {
    const small = window.innerWidth < 800, placed: { x: number; y: number; w: number }[] = [];
    try {
      it.current = new Solid(canvas.current!, model, { count: small ? Math.min(count, 34000) : count, shift, onLabels: (spots) => {
        const s = state.current;
        placed.length = 0;
        spots.map((p, i) => ({ ...p, i })).sort((a, b) => a.y - b.y).forEach(({ x, y, front, i }) => {
          const el = tags.current[i];
          if (!el) return;
          const w = el.offsetWidth, on = s.focus === i;
          let top = y - 14;
          const left = Math.max(6, Math.min((box.current?.clientWidth ?? 0) - w - 6, x - w / 2));
          for (const p of placed) if (left < p.x + p.w + 6 && p.x < left + w + 6 && top < p.y + 31) top = p.y + 31; // names never sit on each other
          const show = s.labels && (on || (s.focus < 0 && front && (!small || spots.length < 9)));
          if (show) placed.push({ x: left, y: top, w });
          el.dataset.off = show ? "0" : "1";
          el.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
        });
      } });
    } catch { setFlat(true); }
    return () => { it.current?.destroy(); it.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- made once; the effects below change it

  useEffect(() => { it.current?.show(model); }, [model]);
  useEffect(() => { const s = it.current; if (!s) return; s.focus = focus; s.open = open; s.lab = lab; s.clarity = clarity; if (shift) s.shift = shift; s.wake(); }, [focus, open, lab, clarity, shift, model]);
  useEffect(() => { // the wheel zooms only where the model has the page to itself; it needs a listener that may stop the page scrolling
    const el = box.current;
    if (!hold || !el) return;
    const wheel = (e: WheelEvent) => { const s = it.current; if (!s) return; e.preventDefault(); s.zoom = Math.max(0.7, Math.min(3, s.zoom * Math.exp(-e.deltaY * 0.0012))); s.wake(); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [hold]);

  const at = (e: React.PointerEvent) => { const r = box.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as [number, number]; };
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
      {flat && <img src={`/models/${model.id}.webp`} alt={say(model.name, hi)} className="absolute inset-0 h-full w-full object-contain [mask-image:radial-gradient(closest-side,#000_62%,transparent)]" />}
      {labels && !flat && model.parts.map((p, i) => (
        <button key={`${model.id}${i}`} type="button" ref={(el) => { tags.current[i] = el; }} data-off="1" className="tag" aria-pressed={focus === i} tabIndex={-1}
          style={{ "--c": p.colour } as React.CSSProperties} onClick={() => onFocus?.(focus === i ? -1 : i)}>{say(p.name, hi)}</button>
      ))}
      {children}
    </div>
  );
}
