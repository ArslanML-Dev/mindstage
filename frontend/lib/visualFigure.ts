import type { Visual } from "./api";
import { evalFormula } from "./formula";
import { ball, curve, figureNamed, line, shade } from "./figures";
import { modelById } from "./models";
import type { Figure, Part, Pen, Pigment } from "./grains";
import { inkOf as darkOf } from "./solid";

/** Any picture the AI chooses, turned into a grain figure. `names` are what each part is called, for labels and words. */
export type Picture = { figure: Figure; names: string[]; labels: { part: number; x: number; y: number }[]; tints?: string[] };
/** The colour of a real thing as text: dark on a light page, light on a dark one. */
const wordInk = (colour: string) => `light-dark(${darkOf(colour)}, color-mix(in srgb, ${colour} 60%, #fff))`;
/** The colour a part has in words. A 3D model's parts keep the colours of the real thing. */
export const tintOf = (pic: Picture, part: number) => pic.tints?.[part] ?? inkOf(pic.figure.parts[part]?.colour ?? pigment(part));

const ORDER: Pigment[] = ["haldi", "mor", "rani", "jamun", "patta"];
export const pigment = (i: number): Pigment => ORDER[i % ORDER.length];
const COLOURS: Record<string, Pigment> = { yellow: "haldi", blue: "mor", pink: "rani", purple: "jamun", green: "patta", grey: "ink" };
/** The pigment as text: darker on white, lighter on black, so it always reads. */
export const inkOf = (c: Pigment) => `var(--t-${c})`;

export { evalFormula };

type Shape = Extract<Visual, { type: "drawing" }>["parts"][number]["shapes"][number];

/** A smooth line through every point (Catmull-Rom), or straight edges. */
function trace(c: Pen, pts: number[][], curved: boolean, closed: boolean) {
  const n = pts.length, at = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p, a, b, q] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    if (curved && n > 2) c.bezierCurveTo(a[0] + (b[0] - p[0]) / 6, a[1] + (b[1] - p[1]) / 6, b[0] - (q[0] - a[0]) / 6, b[1] - (q[1] - a[1]) / 6, b[0], b[1]);
    else c.lineTo(b[0], b[1]);
  }
  if (closed) c.closePath();
}

function shape(c: Pen, s: Shape) {
  if (s.kind === "dots") { s.points.forEach(([x, y]) => ball(c, x, y, s.r, 1, 0.5)); return; }
  if (s.kind === "line") { trace(c, s.points, s.curved, false); c.lineWidth = Math.max(1.1, s.width); c.stroke(); return; }
  if (s.kind === "circle") {
    const [x, y] = s.points[0], ry = s.ry ?? s.r;
    c.save(); c.translate(x, y); c.scale(1, ry / s.r);
    if (s.outline) { c.lineWidth = 1.8; c.beginPath(); c.arc(0, 0, s.r, 0, 7); c.stroke(); c.globalAlpha = 0.12; c.fill(); }
    else ball(c, 0, 0, s.r, 0.95, 0.3);
    c.restore();
    return;
  }
  trace(c, s.points, s.curved, true);
  if (s.outline) c.globalAlpha = 0.12;
  const xs = s.points.map((p) => p[0]), ys = s.points.map((p) => p[1]);
  c.fillStyle = s.outline ? "#000" : shade(c, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 0.3, 0.95);
  c.fill();
  c.globalAlpha = 1; c.lineWidth = 1.6; c.stroke();
}

const arrow = (c: Pen, a: number[], b: number[], bend: number, w = 0.9) => {
  const mid = [(a[0] + b[0]) / 2 - (b[1] - a[1]) * bend, (a[1] + b[1]) / 2 + (b[0] - a[0]) * bend];
  const at = (t: number): [number, number] => [0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * mid[k] + t * t * b[k]) as [number, number];
  line(c, curve(at, 0, 1, 24), w, 0.85);
  const e = at(1), p = at(0.93), g = Math.atan2(e[1] - p[1], e[0] - p[0]);
  for (const s of [-0.5, 0.5]) line(c, [e, [e[0] - Math.cos(g + s) * 3.4, e[1] - Math.sin(g + s) * 3.4]], w * 1.2);
};

type Flow = Extract<Visual, { type: "flowchart" }>;
/** Which row each box sits in: one below the longest-known thing that leads to it. */
export function flowRows(v: Flow): number[][] {
  const at = new Map(v.nodes.map((n, i) => [n.id, i])), level: Record<number, number> = {};
  const into = new Set(v.edges.map((e) => at.get(e.to)));
  const queue = v.nodes.map((_, i) => i).filter((i) => !into.has(i));
  if (!queue.length) queue.push(0);
  queue.forEach((i) => (level[i] = 0));
  for (let q = 0; q < queue.length; q++) for (const e of v.edges) {
    const a = at.get(e.from), b = at.get(e.to);
    if (a === queue[q] && b !== undefined && level[b] === undefined) { level[b] = level[a] + 1; queue.push(b); }
  }
  const rows: number[][] = [];
  v.nodes.forEach((_, i) => (rows[level[i] ?? 0] ??= []).push(i));
  // A row of more than three is too tight to label on a phone, so it wraps.
  return rows.filter(Boolean).flatMap((r) => (r.length > 3 ? [r.slice(0, Math.ceil(r.length / 2)), r.slice(Math.ceil(r.length / 2))] : [r]));
}

function flow(v: Flow, h: number): Picture {
  const rows = flowRows(v), step = h / rows.length, r = Math.min(8, step * 0.2), pos: number[][] = [];
  rows.forEach((row, y) => row.forEach((i, x) => { pos[i] = [((x + 0.5) * 100) / row.length, step * y + step * 0.32]; }));
  const at = new Map(v.nodes.map((n, i) => [n.id, i]));
  const edges = v.edges.flatMap((e): Part[] => {
    const from = at.get(e.from), to = at.get(e.to);
    if (from === undefined || to === undefined || from === to) return [];
    return [{ name: "", colour: "ink", weight: 0.9, after: Math.max(from, to), draw: (c) => {
      const a = pos[from], b = pos[to], d = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d, g = r + 2.2;
      arrow(c, [a[0] + ux * g, a[1] + uy * g], [b[0] - ux * g, b[1] - uy * g], uy < -0.1 ? 0.35 : Math.abs(uy) < 0.1 ? 0 : (a[0] - b[0]) * 0.002);
    } }];
  });
  return { names: v.nodes.map((n) => n.label), labels: pos.map(([x, y], part) => ({ part, x, y: y + r + 1 })),
    figure: { id: "", h, parts: [...v.nodes.map((n, i): Part => ({ name: n.label, colour: pigment(i), weight: 1.2, draw: (c) => ball(c, pos[i][0], pos[i][1], r, 1, 0.35) })), ...edges] } };
}

/** `h` is the height of the sheet when its width is 100. Left out, the picture is square, for small previews. */
export function pictureOf(v: Visual, h = 100): Picture {
  const pic = build(v, h);
  if (v.type !== "model") pic.figure = { ...pic.figure, id: `${h}:${JSON.stringify(v)}` };
  return pic;
}

function build(v: Visual, h: number): Picture {
  if (v.type === "drawing") {
    return { names: v.parts.map((p) => p.name), labels: [], figure: { id: "", h: 100, cut: true,
      parts: v.parts.map((p): Part => ({ name: p.name, colour: COLOURS[p.colour] ?? "ink", draw: (c) => p.shapes.forEach((s) => { c.save(); shape(c, s); c.restore(); }) })) } };
  }
  if (v.type === "model") {
    const m = modelById(v.id);
    return { names: v.parts.map((p) => p.name.replace(/^The /, "")), labels: [], figure: figureNamed(m?.topic ?? v.id), tints: v.parts.map((p) => wordInk(m?.parts.find((q) => q.name[0] === p.name)?.colour ?? "#33433f")) };
  }
  if (v.type === "flowchart") return flow(v, h);
  if (v.type === "cycle") {
    const n = v.steps.length, R = 36, r = n > 4 ? 8.5 : 10, a = (i: number) => (i / n) * Math.PI * 2 - Math.PI / 2;
    const at = (t: number, rad = R): [number, number] => [50 + Math.cos(t) * rad, 50 + Math.sin(t) * rad], gap = (r + 3) / R;
    return { names: v.steps.map((s) => s.label), labels: [], figure: { id: "", h: 100, parts: [
      ...v.steps.map((s, i): Part => ({ name: s.label, colour: pigment(i), draw: (c) => ball(c, ...at(a(i)), r, 1, 0.3) })),
      ...v.steps.map((_, i): Part => ({ name: "", colour: "ink", weight: 1.1, after: Math.min(i + 1, n - 1), draw: (c) => {
        const end = a(i + 1) - gap;
        line(c, curve((t) => at(t), a(i) + gap, end, 30), 1.5, 0.9);
        for (const s of [-3, 3]) line(c, [at(end), at(end - 0.1, R + s)], 1.5);
      } }))] } };
  }
  if (v.type === "chart" && v.chart_type === "bar") {
    const max = Math.max(...v.values, 0) || 1, n = v.values.length, row = 100 / n;
    return { names: v.labels, labels: [], figure: { id: "", h: 100, parts: v.values.map((val, i): Part => ({ name: v.labels[i], colour: pigment(i), draw: (c) => {
      const w = Math.max(1, (Math.max(0, val) / max) * 100);
      c.fillStyle = shade(c, 0, 0, w, 0, 0.45, 1); c.fillRect(0, row * i + row * 0.12, w, row * 0.76);
    } })) } };
  }
  if (v.type === "chart" || v.type === "slider") {
    let ys: number[];
    if (v.type === "chart") ys = v.values;
    else ys = Array.from({ length: 81 }, (_, i) => evalFormula(v.formula, v.min + ((v.max - v.min) * i) / 80) ?? 0);
    const lo = Math.min(0, ...ys), hi = Math.max(...ys, lo + 1e-9), px = (i: number) => (i / (ys.length - 1)) * 100, py = (y: number) => h - 2 - ((y - lo) / (hi - lo)) * (h * 0.86);
    const top = ys.map((y, i) => [px(i), py(y)]);
    return { names: [v.type === "slider" ? v.result_label : v.title], labels: v.type === "chart" ? top.map(([x, y], i) => ({ part: i, x, y })) : [], figure: { id: "", h, parts: [
      { name: "", colour: v.type === "slider" ? "mor" : "jamun", draw: (c) => { c.fillStyle = shade(c, 0, 0, 0, h, 0.95, 0.2); c.beginPath(); c.moveTo(0, h - 2); top.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(100, h - 2); c.fill(); } },
      { name: "", colour: "rani", weight: 3, draw: (c) => { line(c, top, 1.3); if (v.type === "chart") top.forEach(([x, y]) => ball(c, x, y, 2, 1, 1)); } },
      { name: "", colour: "ink", weight: 2, draw: (c) => line(c, [[0, h - 1], [100, h - 1]], 0.8) }] } };
  }
  if (v.type === "compare") {
    // Two halves of one shape: pulled apart, so what differs is what you see.
    const half = (side: -1 | 1, colour: Pigment, name: string): Part => ({ name, colour, draw: (c) => {
      c.beginPath(); c.arc(50 + side * 3, h / 2, h * 0.44, side < 0 ? Math.PI / 2 : -Math.PI / 2, side < 0 ? Math.PI * 1.5 : Math.PI / 2); c.closePath();
      c.fillStyle = side < 0 ? shade(c, 0, 0, 100, h, 1, 0.25) : shade(c, 100, 0, 0, h, 1, 0.25); c.fill(); } });
    return { names: [v.left.title, v.right.title], labels: [], figure: { id: "", h, parts: [half(-1, "mor", v.left.title), half(1, "rani", v.right.title)] } };
  }
  if (v.type === "timeline") {
    const n = v.events.length, at = (i: number): [number, number] => [10 + (80 * i) / (n - 1), 82 - (64 * i) / (n - 1) + (i % 2 ? 7 : -7)];
    return { names: v.events.map((e) => e.when), labels: [], figure: { id: "", h: 100, parts: [...v.events.map((e, i): Part => ({ name: e.when, colour: pigment(i), draw: (c) => ball(c, ...at(i), 8, 1, 0.3) })),
      { name: "", colour: "ink", draw: (c) => { for (let i = 0; i < n - 1; i++) line(c, [at(i), at(i + 1)], 1.2, 0.8); } }] } };
  }
  // Key facts: slices of one round thing.
  const n = v.facts.length, a = (i: number) => (i / n) * Math.PI * 2 - Math.PI / 2;
  return { names: v.facts.map((f) => f.text), labels: [], figure: { id: "", h: 100, parts: v.facts.map((f, i): Part => ({ name: f.text, colour: pigment(i), draw: (c) => {
    const m = (a(i) + a(i + 1)) / 2, x = 50 + Math.cos(m) * 3.4, y = 50 + Math.sin(m) * 3.4, g = c.createRadialGradient(x, y, 12, x, y, 42);
    g.addColorStop(0, "rgba(0,0,0,.3)"); g.addColorStop(1, "rgba(0,0,0,1)");
    c.fillStyle = g; c.beginPath(); c.arc(x, y, 42, a(i), a(i + 1)); c.arc(x, y, 14, a(i + 1), a(i), true); c.fill();
  } })) } };
}

/** How many parts a picture is built up in; 1 for a picture that only makes sense whole. */
export function stepsOf(v: Visual): number {
  if (v.type === "drawing" || v.type === "model") return v.parts.length;
  if (v.type === "flowchart") return v.nodes.length;
  if (v.type === "cycle") return v.steps.length;
  if (v.type === "timeline") return v.events.length;
  if (v.type === "keyfacts") return v.facts.length;
  if (v.type === "compare") return 2;
  return v.type === "chart" && v.chart_type === "bar" ? v.values.length : 1;
}

export type Word = { text: string; part?: number };
/** Finds each part's name in the story, so the word can carry the part's colour. The longest names go first. */
export function wordsOf(story: string, names: string[]): Word[] {
  let words: Word[] = [{ text: story }];
  const order = names.map((name, part) => ({ name: name.trim(), part })).filter((n) => n.name.length > 1 && n.name.length <= 40).sort((a, b) => b.name.length - a.name.length);
  for (const { name, part } of order) {
    const stem = name.replace(/s$/i, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), find = new RegExp(`(^|[^\\p{L}\\d])(${stem}(?:e?s)?)(?![\\p{L}\\d])`, "iu");
    for (let i = 0; i < words.length; i++) {
      const hit = words[i].part === undefined && find.exec(words[i].text);
      if (!hit) continue;
      const { text } = words[i], from = hit.index + hit[1].length;
      words = [...words.slice(0, i), { text: text.slice(0, from) }, { text: hit[2], part }, { text: text.slice(from + hit[2].length) }, ...words.slice(i + 1)];
      break;
    }
  }
  return words.filter((w) => w.text);
}
