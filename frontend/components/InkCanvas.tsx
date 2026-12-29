"use client";
import { useEffect, useRef, useState } from "react";
import type { Pigment } from "@/lib/grains";
import { along, H, newId, onSheet, paint, simplify, textSize, touches, W as NARROW, type Ink, type Stroke } from "@/lib/ink";

type Speck = { x: number; y: number; dx: number; dy: number; colour: string; size: number };
type Props = { strokes: Stroke[]; ink?: Ink | null; onAdd?: (s: Stroke) => void; onErase?: (s: Stroke[]) => void; quiet?: boolean; w?: number /* the sheet's width in units */ };

/**
 * A see-through sheet of ink over whatever it covers. With `ink` it can be drawn on by finger, pen or mouse. Marks that
 * arrive from someone else are drawn as if by hand, and marks that are taken away break up into grains.
 */
export default function InkCanvas({ strokes, ink = null, onAdd, onErase, quiet = false, w: W = NARROW }: Props) {
  const box = useRef<HTMLDivElement>(null), still = useRef<HTMLCanvasElement>(null), moving = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(0), [theme, setTheme] = useState(0);
  const [typing, setTyping] = useState<{ x: number; y: number } | null>(null);
  const shown = useRef<Stroke[] | null>(null), mine = useRef(new Set<string>()), growing = useRef(new Map<string, number>()), specks = useRef<{ from: number; list: Speck[] }[]>([]);
  const draft = useRef<Stroke | null>(null), hand = useRef<number | null>(null), penSeen = useRef(false), rubbed = useRef(new Set<string>()), raf = useRef(0);
  const look = useRef<{ colour: Record<string, string>; font: string }>({ colour: {}, font: "sans-serif" });
  const latest = useRef(strokes);
  latest.current = strokes;

  useEffect(() => {
    const el = box.current!, size = new ResizeObserver(() => setScale(el.clientWidth / W));
    size.observe(el);
    const dark = matchMedia("(prefers-color-scheme: dark)"), again = () => setTheme((t) => t + 1);
    dark.addEventListener("change", again);
    const attr = new MutationObserver(again);
    attr.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => { size.disconnect(); attr.disconnect(); dark.removeEventListener("change", again); cancelAnimationFrame(raf.current); };
  }, [W]);

  const pen = (canvas: HTMLCanvasElement) => {
    const c = canvas.getContext("2d")!, d = canvas.width / W;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(d, 0, 0, d, 0, 0);
    return c;
  };
  const mark = (c: CanvasRenderingContext2D, s: Stroke, share = 1) => paint(c, s, look.current.colour[s.c], look.current.font, share);
  const settled = () => { if (still.current?.width) { const c = pen(still.current); latest.current.forEach((s) => { if (!growing.current.has(s.id)) mark(c, s); }); } };

  /** The moving layer: the mark under the hand, marks arriving, and grains leaving. Runs only while something moves. */
  const wake = () => { if (!raf.current) raf.current = requestAnimationFrame(tick); };
  function tick(now: number) {
    raf.current = 0;
    if (!moving.current?.width) return;
    const c = pen(moving.current);
    let landed = false;
    for (const s of latest.current) {
      const from = growing.current.get(s.id);
      if (from === undefined) continue;
      const share = (now - from) / Math.min(1100, 220 + s.p.length * 5);
      if (share >= 1) { growing.current.delete(s.id); landed = true; }
      mark(c, s, Math.max(0.01, Math.min(1, share)));
    }
    if (landed) settled();
    specks.current = specks.current.filter((g) => now - g.from < 750);
    for (const g of specks.current) {
      const t = Math.max(0, now - g.from) / 750, out = 1 - (1 - t) ** 3;
      c.globalAlpha = 1 - t * t;
      for (const s of g.list) { c.fillStyle = s.colour; c.fillRect(s.x + s.dx * out, s.y + s.dy * out + 60 * t * t, s.size, s.size); }
    }
    c.globalAlpha = 1;
    if (draft.current) mark(c, draft.current);
    if (growing.current.size || specks.current.length) wake();
  }

  useEffect(() => {
    if (!scale) return;
    const el = box.current!, d = Math.min(devicePixelRatio || 1, 2), style = getComputedStyle(el);
    for (const canvas of [still.current!, moving.current!]) {
      const w = Math.round(W * scale * d);
      if (canvas.width !== w) { canvas.width = w; canvas.height = Math.round(H * scale * d); }
    }
    const probe = document.createElement("i");
    el.append(probe);
    for (const p of ["ink", "haldi", "mor", "rani", "jamun", "patta"]) { probe.style.color = `var(--g-${p})`; look.current.colour[p] = getComputedStyle(probe).color; }
    probe.remove();
    look.current.font = style.fontFamily;

    const before = shown.current, now = performance.now(), calm = quiet || matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (before && !calm) {
      const was = new Set(before.map((s) => s.id)), is = new Set(strokes.map((s) => s.id));
      let wait = 0; // several marks arriving together are drawn one after another
      for (const s of strokes) if (!was.has(s.id) && !mine.current.has(s.id)) { growing.current.set(s.id, now + wait); wait = Math.min(2500, wait + 160); }
      const gone = before.filter((s) => !is.has(s.id)), gap = Math.max(5, (gone.reduce((n, s) => n + s.p.length, 0) / 2500) * 12);
      if (gone.length) specks.current.push({ from: now, list: gone.flatMap((s) => along(s, gap).flatMap(([x, y]) => [0, 1].map((): Speck => {
        const a = Math.random() * 7, far = 20 + Math.random() * 120;
        return { x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 10, dx: Math.cos(a) * far, dy: Math.sin(a) * far, colour: look.current.colour[s.c], size: 3 + Math.random() * 4 };
      }))) });
    }
    shown.current = strokes;
    settled();
    wake();
  }, [strokes, scale, theme, W]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (ink?.tool !== "text") setTyping(null); }, [ink?.tool]);

  const at = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return onSheet(((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H, W);
  };
  const add = (s: Stroke) => { mine.current.add(s.id); onAdd?.(s); };
  function rub(e: React.PointerEvent) {
    const [x, y] = at(e), hit = latest.current.filter((s) => !rubbed.current.has(s.id) && touches(s, x, y, 16));
    hit.forEach((s) => rubbed.current.add(s.id));
    if (hit.length) onErase?.(hit);
  }

  function down(e: React.PointerEvent) {
    if (!ink || hand.current !== null || e.button > 0) return;
    if (e.pointerType === "pen") penSeen.current = true;
    else if (e.pointerType === "touch" && penSeen.current) return; // a palm resting beside the pen
    if (typing) return; // this tap finishes the words being typed
    const [x, y] = at(e);
    if (ink.tool === "hand") return;
    if (ink.tool === "text") { e.preventDefault(); setTyping({ x, y }); return; }
    hand.current = e.pointerId;
    try { box.current!.setPointerCapture(e.pointerId); } catch { /* the pointer already left */ }
    if (ink.tool === "erase") { rubbed.current.clear(); rub(e); return; }
    draft.current = { id: newId(), t: ink.tool, c: ink.colour, w: ink.width, p: ink.tool === "pen" || ink.tool === "marker" ? [x, y] : [x, y, x, y] };
    wake();
  }
  function move(e: React.PointerEvent) {
    if (e.pointerId !== hand.current) return;
    const s = draft.current;
    if (!s) { rub(e); return; }
    if (s.t === "pen" || s.t === "marker") {
      const native = e.nativeEvent, points = native.getCoalescedEvents?.() ?? [];
      for (const q of points.length ? points : [native]) {
        const [x, y] = at(q), n = s.p.length;
        if (Math.hypot(x - s.p[n - 2], y - s.p[n - 1]) >= 2) s.p.push(x, y);
      }
    } else { const [x, y] = at(e); s.p[2] = x; s.p[3] = y; }
    wake();
  }
  function up(e: React.PointerEvent) {
    if (e.pointerId !== hand.current) return;
    hand.current = null;
    const s = draft.current;
    draft.current = null;
    if (!s) return;
    const loose = s.t === "pen" || s.t === "marker";
    if (loose || Math.hypot(s.p[2] - s.p[0], s.p[3] - s.p[1]) > 12) add(loose ? { ...s, p: simplify(s.p) } : s);
    wake();
  }
  function write(text: string) {
    if (typing && ink && text.trim()) add({ id: newId(), t: "text", c: ink.colour, w: ink.width, p: [typing.x, typing.y], text: text.trim().slice(0, 120) });
    setTyping(null);
  }

  return (
    <div ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      className={`absolute inset-0 z-[5] select-none ${ink ? "touch-none" : "pointer-events-none"} ${ink?.tool === "text" ? "cursor-text" : ink ? "cursor-crosshair" : ""}`}>
      <canvas ref={still} data-ink className="absolute inset-0 h-full w-full" aria-hidden />
      <canvas ref={moving} data-ink className="absolute inset-0 h-full w-full" aria-hidden />
      {typing && ink && (
        <input autoFocus maxLength={120} aria-label="Words to put on the board" enterKeyHint="done"
          onBlur={(e) => write(e.target.value)} onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") write(e.currentTarget.value); if (e.key === "Escape") setTyping(null); }}
          className="absolute -translate-y-1/2 border-b-2 border-dashed border-current bg-transparent font-semibold outline-0"
          style={{ left: `${(typing.x / W) * 100}%`, top: `${(typing.y / H) * 100}%`, width: `${Math.max(18, (1 - typing.x / W) * 100)}%`, fontSize: Math.max(16, textSize(ink.width) * scale), color: `var(--g-${ink.colour})` }} />
      )}
    </div>
  );
}
