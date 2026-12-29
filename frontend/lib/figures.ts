import { rand, type Figure, type Part, type Pen } from "./grains";

/** Hand-drawn figures. Opacity is density, so shading is just a gradient of alpha. */
type XY = [number, number];
export const shade = (c: Pen, x0: number, y0: number, x1: number, y1: number, a: number, b: number) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, `rgba(0,0,0,${b})`); return g; };
export const ball = (c: Pen, x: number, y: number, r: number, a = 0.95, b = 0.25) => { const g = c.createRadialGradient(x + r * 0.35, y + r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, `rgba(0,0,0,${b})`); g.addColorStop(1, `rgba(0,0,0,${a})`); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
export const line = (c: Pen, pts: number[][], w = 1, a = 1) => { c.globalAlpha = a; c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.globalAlpha = 1; };
export const curve = (f: (t: number) => XY, a: number, b: number, n = 60): XY[] => Array.from({ length: n + 1 }, (_, i) => f(a + (b - a) * i / n));
const rate = (x: number) => 84 - 60 * (1 - Math.exp(-Math.max(0, x - 12) / 15)); // light on x, rate of photosynthesis up

const leafPath = (c: Pen) => { c.beginPath(); c.moveTo(27, 81); c.bezierCurveTo(14, 54, 34, 27, 80, 23); c.bezierCurveTo(83, 62, 60, 88, 27, 81); };
const drop = (c: Pen, x: number, y: number, r: number) => { c.beginPath(); c.moveTo(x, y - r * 1.9); c.bezierCurveTo(x + r * 0.5, y - r, x + r, y - r * 0.4, x + r, y + r * 0.1); c.arc(x, y + r * 0.1, r, 0, Math.PI); c.bezierCurveTo(x - r, y - r * 0.4, x - r * 0.5, y - r, x, y - r * 1.9); c.fill(); };

const DRAWN = {
  leaf: { parts: [
    { name: "Leaf", colour: "patta", weight: 1.15, draw(c: Pen) {
      leafPath(c); c.fillStyle = shade(c, 30, 36, 64, 80, 0.2, 0.95); c.fill();
      c.save(); leafPath(c); c.clip(); c.lineWidth = 2.6; leafPath(c); c.stroke();
      c.globalCompositeOperation = "destination-out";
      line(c, curve((t) => [27 + 53 * t, 81 - 58 * t - Math.sin(t * 3.1) * 4], 0, 1), 3);
      for (let i = 1; i < 8; i++) { const t = i / 8.4, x = 27 + 53 * t, y = 81 - 58 * t - Math.sin(t * 3.1) * 4, l = 25 * Math.sin(t * 3) + 6;
        line(c, [[x, y], [x - l * 0.28 + 3, y - l]], 1.1); line(c, [[x, y], [x + l, y + l * 0.2 - 2]], 1.1); }
      c.restore(); } },
    { name: "Sunlight", colour: "haldi", weight: 1.15, draw(c: Pen) {
      ball(c, 15, 15, 12.5, 1, 0.55);
      for (let i = 0; i < 6; i++) { const a = 0.3 + i * 0.19; const p = (r: number): XY => [15 + Math.cos(a) * r, 15 + Math.sin(a) * r]; line(c, [p(16.5), p(26 + (i % 2) * 5)], 1.3, 0.95); } } },
    { name: "Water", colour: "mor", weight: 1.5, draw(c: Pen) {
      line(c, curve((t) => [27 + 47 * t, 81 - 51 * t - Math.sin(t * 2.75) * 4], 0, 1), 1.3, 0.9);
      line(c, [[27, 81], [22, 90], [20, 99]], 2.6, 0.9); drop(c, 11, 92, 3.2); drop(c, 31, 95, 2.5); drop(c, 6, 82, 2.1); } },
    { name: "Carbon dioxide", colour: "jamun", weight: 1.35, draw(c: Pen) {
      for (const [x, y, a, r] of [[88, 66, 0.5, 3.1], [75, 82, -0.3, 3.3], [93, 84, 0.2, 2.7], [57, 94, 0.15, 2.7]]) {
        const X = Math.cos(a), Y = Math.sin(a); ball(c, x - X * r * 1.75, y - Y * r * 1.75, r); ball(c, x + X * r * 1.75, y + Y * r * 1.75, r); ball(c, x, y, r * 0.8, 1, 0.9); } } },
    { name: "Oxygen", colour: "rani", weight: 1.35, draw(c: Pen) {
      for (const [x, y, a, r] of [[88, 31, 0.4, 3.2], [92, 12, -0.5, 3], [72, 9, 0.3, 2.7], [55, 15, -0.2, 2.2]]) {
        const X = Math.cos(a), Y = Math.sin(a); ball(c, x - X * r * 0.85, y - Y * r * 0.85, r); ball(c, x + X * r * 0.85, y + Y * r * 0.85, r); } } },
  ] },
  chloroplast: { parts: [
    { name: "Chloroplast", colour: "ink", weight: 0.62, draw(c: Pen) {
      c.save(); c.translate(52, 60); c.rotate(-0.1);
      c.beginPath(); c.ellipse(0, 0, 45, 29, 0, 0, 7); c.fillStyle = shade(c, 0, -29, 0, 29, 0.03, 0.3); c.fill(); c.lineWidth = 1.7; c.stroke();
      c.globalAlpha = 0.7; c.lineWidth = 0.9; c.beginPath(); c.ellipse(0, 0, 41.5, 25.6, 0, 0, 7); c.stroke();
      c.lineWidth = 1; for (const [a, b, y] of [[-24, -8, 7], [-8, 8, -5], [8, 25, 6], [-20, 2, 14]]) { c.beginPath(); c.moveTo(a, y); c.quadraticCurveTo((a + b) / 2, y + 2.5, b, y); c.stroke(); }
      c.restore(); } },
    { name: "Chlorophyll", colour: "patta", weight: 1.1, draw(c: Pen) {
      for (const [x, y, n] of [[27, 71, 6], [44, 75, 5], [52, 57, 6], [69, 72, 6], [80, 57, 4], [34, 50, 3]]) for (let i = 0; i < n; i++) {
        const Y = y - i * 3.5; c.fillStyle = shade(c, x - 7, Y, x + 7, Y, 0.95, 0.4); c.beginPath(); c.ellipse(x, Y, 7, 1.35, 0, 0, 7); c.fill(); } } },
    { name: "Light", colour: "haldi", weight: 1.3, draw(c: Pen) {
      for (let i = 0; i < 4; i++) { const ox = 6 + i * 15; line(c, curve((t) => { const s = Math.sin(t * 24) * 1.7; return [ox + t * 22 + s * 0.8, 2 + t * 33 - s * 0.5]; }, 0, 1, 90), 1.4, 0.95); } } },
    { name: "Red and blue light", colour: "jamun", weight: 1, draw(c: Pen) { for (const [x, y] of [[29, 38], [47, 35], [64, 41], [77, 37]]) ball(c, x, y, 2.3, 1, 0.6); } },
  ] },
  curve: { parts: [
    { name: "Light is the limit", colour: "haldi", weight: 1, draw(c: Pen) {
      c.fillStyle = shade(c, 0, 24, 0, 84, 0.95, 0.28); c.beginPath(); c.moveTo(12, 84); curve((x) => [x, rate(x)], 12, 46).forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(46, 84); c.fill(); } },
    { name: "Something else is the limit", colour: "jamun", weight: 1, draw(c: Pen) {
      c.fillStyle = shade(c, 0, 24, 0, 84, 0.95, 0.28); c.beginPath(); c.moveTo(47.5, 84); curve((x) => [x, rate(x)], 47.5, 95).forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(95, 84); c.fill(); } },
    { name: "Axes", colour: "ink", weight: 1.2, draw(c: Pen) { line(c, [[9, 12], [9, 87], [97, 87]], 0.9); } },
  ] },
  dna: { parts: [
    { name: "One strand", colour: "rani", draw(c: Pen) { helix(c, 0); } },
    { name: "The other strand", colour: "mor", draw(c: Pen) { helix(c, Math.PI); } },
    { name: "Base pairs", colour: "haldi", weight: 1.1, draw(c: Pen) { rungs(c, 0); } },
    { name: "Base pairs", colour: "jamun", weight: 1.1, draw(c: Pen) { rungs(c, 1); } },
  ] },
  gravity: { parts: [
    { name: "Space", colour: "ink", weight: 0.55, draw(c: Pen) {
      const dip = (x: number, y: number): XY => { const X = 50 + (x - 50) * (0.55 + y / 130), Y = 38 + y * 0.5, d = Math.hypot(x - 50, (y - 48) * 1); return [X, Y + 30 * Math.exp(-(d * d) / 260)]; };
      for (let i = 0; i <= 14; i++) { line(c, curve((y) => dip(-8 + i * 116 / 14, y), 0, 100), 0.55, 0.85); line(c, curve((x) => dip(x, i * 100 / 14), -8, 108), 0.55, 0.85); } } },
    { name: "The star", colour: "haldi", weight: 1.7, draw(c: Pen) { ball(c, 50, 57, 14, 1, 0.4); } },
    { name: "The orbit", colour: "jamun", weight: 1.6, draw(c: Pen) { c.lineWidth = 1; c.beginPath(); c.ellipse(50, 56, 39, 15, -0.12, -0.5, Math.PI + 0.35); c.stroke(); } },
    { name: "The planet", colour: "rani", weight: 1.8, draw(c: Pen) { ball(c, 86, 46, 5.4, 1, 0.35); } },
  ] },
  magnet: { parts: [
    { name: "North", colour: "rani", weight: 1.1, draw(c: Pen) { c.fillStyle = shade(c, 34, 42, 50, 58, 0.55, 1); c.fillRect(32, 43, 17.4, 14); } },
    { name: "South", colour: "mor", weight: 1.1, draw(c: Pen) { c.fillStyle = shade(c, 50, 58, 68, 42, 0.55, 1); c.fillRect(50.6, 43, 17.4, 14); } },
    { name: "The field", colour: "ink", weight: 1.1, draw(c: Pen) { field(c); } },
  ] },
  stomata: { parts: [
    { name: "Guard cells", colour: "ink", weight: 0.8, draw(c: Pen) { for (const s of [-1, 1]) { c.save(); c.translate(50, 50); c.scale(s, 1); c.beginPath(); c.moveTo(0, -36); c.bezierCurveTo(36, -36, 36, 36, 0, 36); c.bezierCurveTo(14, 18, 14, -18, 0, -36); c.fillStyle = shade(c, 6, 0, 28, 0, 0.85, 0.2); c.fill(); c.lineWidth = 1.4; c.stroke(); c.restore(); } } },
    { name: "Carbon dioxide in", colour: "jamun", weight: 1.4, draw(c: Pen) { for (const [x, y] of [[50, 40], [48, 52], [52, 64], [44, 8], [58, 6]]) ball(c, x, y, 3.2); } },
    { name: "Water out", colour: "mor", weight: 1.4, draw(c: Pen) { for (const [x, y] of [[12, 30], [8, 60], [90, 38], [88, 72], [70, 92], [30, 93]]) drop(c, x, y, 3.2); } },
  ] },
  osmosis: { parts: [
    { name: "Water", colour: "mor", draw(c: Pen) { for (let i = 0; i < 46; i++) { const l = i < 34; ball(c, l ? 6 + rand(i + 3) * 36 : 58 + rand(i + 3) * 36, 10 + rand(i + 60) * 80, 2.7, 0.95, 0.5); } } },
    { name: "Membrane", colour: "ink", draw(c: Pen) { for (let y = 6; y < 96; y += 8) line(c, [[50, y], [50, y + 4.6]], 2.4); } },
    { name: "Sugar", colour: "rani", draw(c: Pen) { for (const [x, y] of [[66, 24], [82, 38], [68, 56], [86, 70], [70, 84]]) ball(c, x, y, 6.6, 1, 0.35); } },
  ] },
  membrane: { parts: [
    { name: "Heads", colour: "mor", draw(c: Pen) { for (let i = 0; i < 9; i++) { const x = 6 + i * 11; if (i === 4 || i === 5) continue; ball(c, x, 26 + Math.sin(i * 0.7) * 3, 5, 1, 0.3); ball(c, x, 74 + Math.sin(i * 0.7) * 3, 5, 1, 0.3); } } },
    { name: "Tails", colour: "ink", weight: 0.8, draw(c: Pen) { for (let i = 0; i < 9; i++) { if (i === 4 || i === 5) continue; const x = 6 + i * 11, o = Math.sin(i * 0.7) * 3; for (const s of [-1.8, 1.8]) { line(c, curve((t) => [x + s + Math.sin(t * 9) * 0.7, 32 + o + t * 15], 0, 1, 12), 0.9); line(c, curve((t) => [x + s + Math.sin(t * 9) * 0.7, 68 + o - t * 15], 0, 1, 12), 0.9); } } } },
    { name: "Channel", colour: "rani", draw(c: Pen) { for (const s of [-1, 1]) { c.fillStyle = shade(c, 55 + s * 3, 0, 55 + s * 13, 0, 0.95, 0.35); c.beginPath(); c.ellipse(55.5 + s * 7.4, 50, 5.2, 33, s * 0.06, 0, 7); c.fill(); } } },
  ] },
  sphere: { parts: [
    { name: "Idea", colour: "rani", draw(c: Pen) { ball(c, 50, 50, 34, 0.9, 0.08); } },
    { name: "Ring", colour: "haldi", draw(c: Pen) { c.lineWidth = 2; c.beginPath(); c.ellipse(50, 50, 47, 13, -0.35, 0, 7); c.stroke(); } },
    { name: "Shade", colour: "jamun", weight: 0.8, draw(c: Pen) { c.beginPath(); c.arc(50, 50, 34, 0, 7); c.clip(); c.fillStyle = shade(c, 40, 40, 74, 78, 0, 0.95); c.fillRect(0, 0, 100, 100); } },
  ] },
};
export type FigureName = keyof typeof DRAWN;
export const FIGURES = Object.fromEntries(Object.entries(DRAWN).map(([id, f]) => [id, { id, h: 100, parts: f.parts as Part[] }])) as Record<FigureName, Figure>;

/** A drawing for a name with no picture of its own, such as a topic typed on the home page. */
const KNOWN: [RegExp, FigureName][] = [
  [/photosyn|leaf|leaves|plant/i, "leaf"], [/chloro|light reaction/i, "chloroplast"], [/limiting|rate\b/i, "curve"], [/dna|gene|chromosom|heredity/i, "dna"],
  [/gravit|orbit|planet|solar|newton|space/i, "gravity"], [/magnet|electric field/i, "magnet"], [/stomata|transpir/i, "stomata"], [/osmosis|diffusion/i, "osmosis"], [/membrane|cell\b/i, "membrane"]];
export function figureNamed(name: string): Figure {
  return knownFigure(name) ?? bloom(name.trim().toLowerCase());
}

/** A drawing of the thing itself, if there is one. */
export function knownFigure(name: string): Figure | undefined {
  const known = KNOWN.find(([match]) => match.test(name))?.[1];
  return known && FIGURES[known];
}

/** A form of its own for any other name: the same name always grows the same one. */
function bloom(name: string): Figure {
  let seed = 7;
  for (const ch of name) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
  const pick = (salt: number, n: number) => Math.floor(rand(seed + salt) * n), petals = 3 + pick(1, 5), turn = rand(seed + 2) * 6, fat = 6 + pick(3, 6);
  const colours = (["haldi", "mor", "rani", "jamun", "patta"] as const).slice(), first = pick(4, 5), col = (i: number) => colours[(first + i) % 5];
  const round = (c: Pen, each: (a: number, i: number) => void) => { for (let i = 0; i < petals; i++) { const a = turn + (i / petals) * Math.PI * 2; c.save(); c.translate(50, 50); c.rotate(a); each(a, i); c.restore(); } };
  return { id: `bloom/${name}`, h: 100, cut: true, parts: [
    { name: "", colour: col(0), draw: (c) => round(c, () => { c.fillStyle = shade(c, 10, 0, 44, 0, 0.15, 1); c.beginPath(); c.ellipse(27, 0, 17, fat, 0, 0, 7); c.fill(); }) },
    { name: "", colour: col(2), weight: 1.2, draw: (c) => { c.lineWidth = 1.6; c.beginPath(); c.ellipse(50, 50, 46, 15 + pick(5, 20), turn, 0, 7); c.stroke(); } },
    { name: "", colour: col(1), draw: (c) => ball(c, 50, 50, 9 + pick(6, 4), 1, 0.3) },
    { name: "", colour: col(3), draw: (c) => round(c, () => ball(c, 44, 0, 2.6, 1, 0.5)) }] };
}

function spine(t: number): XY { return [22 + 56 * t, 97 - 94 * t]; }
function strand(t: number, phase: number): number[] { const [x, y] = spine(t), s = Math.sin(t * 13 + phase) * 17; return [x + s * 0.86, y + s * 0.51, Math.cos(t * 13 + phase)]; }
function helix(c: Pen, phase: number) { for (let i = 0; i < 150; i++) { const a = strand(i / 150, phase), b = strand((i + 1) / 150, phase); line(c, [a, b], 2.6 + a[2] * 1.5, 0.62 + a[2] * 0.36); } }
function rungs(c: Pen, half: number) { for (let i = 0; i < 25; i++) { const t = (i + 0.5) / 25, a = strand(t, 0), b = strand(t, Math.PI), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], e = half ? b : a; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 9) continue; line(c, [[m[0] + (e[0] - m[0]) * 0.06, m[1] + (e[1] - m[1]) * 0.06], [m[0] + (e[0] - m[0]) * 0.86, m[1] + (e[1] - m[1]) * 0.86]], 1.35, 0.9); } }
function field(c: Pen) {
  const N = [33, 50], S = [67, 50];
  for (let k = 0; k < 22; k++) for (const [o, sign] of [[N, 1], [S, -1]] as [number[], number][]) {
    let a = (k + 0.5) / 22 * (Math.PI * 2), x = o[0] + Math.cos(a) * 3, y = o[1] + Math.sin(a) * 3; const pts = [[x, y]];
    for (let i = 0; i < 190; i++) { const r1 = Math.hypot(x - N[0], y - N[1]) ** 3 + 1, r2 = Math.hypot(x - S[0], y - S[1]) ** 3 + 1;
      const fx = (x - N[0]) / r1 - (x - S[0]) / r2, fy = (y - N[1]) / r1 - (y - S[1]) / r2, l = Math.hypot(fx, fy) || 1; x += sign * fx / l * 0.8; y += sign * fy / l * 0.8;
      if (Math.hypot(x - (sign > 0 ? S[0] : N[0]), y - 50) < 3) break; pts.push([x, y]); }
    line(c, pts, 0.6, 0.75);
  }
  c.globalCompositeOperation = "destination-out"; c.fillRect(31, 42, 38, 16); c.globalCompositeOperation = "source-over";
}
