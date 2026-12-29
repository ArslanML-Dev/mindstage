import type { Pigment } from "./grains";

/**
 * Ink: marks on a sheet that is 1200 (or 1600) x 900 units on every screen, so a circle drawn round one part of a picture on
 * the classroom board is round the same part on a phone.
 */
export const W = 1200, H = 900;
/** On the big board a sheet is wider: what was there keeps its place on the left, and the rest is room for the pen. */
export const WIDE = 1600;
export type Mark = "pen" | "marker" | "line" | "arrow" | "box" | "circle" | "text";
export type Stroke = { id: string; t: Mark; c: Pigment; w: number; p: number[]; text?: string };
export type Tool = Mark | "erase" | "hand"; // the hand draws nothing: it touches what lies under the ink
export type Ink = { tool: Tool; colour: Pigment; width: number };

export const PIGMENTS: [Pigment, string][] = [["ink", "Black"], ["rani", "Pink"], ["mor", "Blue"], ["patta", "Green"], ["haldi", "Yellow"], ["jamun", "Purple"]];
const PRINT: Record<Pigment, string> = { ink: "#1f1628", rani: "#d61a68", mor: "#008899", patta: "#3f8f2c", haldi: "#e59a00", jamun: "#6240b8" };
const WIDTH = [5, 9, 16], MARKER = [24, 38, 58], TEXT = [36, 54, 84];

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
export const textSize = (w: number) => TEXT[w - 1];
const clamp = (v: number, most: number) => Math.round(Math.max(0, Math.min(most, v)));
export const onSheet = (x: number, y: number, w = W): [number, number] => [clamp(x, w), clamp(y, H)];

/** Drops points that lie on the line between their neighbours (Ramer-Douglas-Peucker): a tenth of the size, same look. */
export function simplify(p: number[], slack = 1.3): number[] {
  const n = p.length / 2;
  if (n < 3) return p;
  const keep = new Uint8Array(n), todo: [number, number][] = [[0, n - 1]];
  keep[0] = keep[n - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop()!, ax = p[a * 2], ay = p[a * 2 + 1], dx = p[b * 2] - ax, dy = p[b * 2 + 1] - ay, len = Math.hypot(dx, dy);
    let far = slack, at = -1;
    for (let i = a + 1; i < b; i++) {
      const x = p[i * 2] - ax, y = p[i * 2 + 1] - ay, d = len ? Math.abs(x * dy - y * dx) / len : Math.hypot(x, y);
      if (d > far) { far = d; at = i; }
    }
    if (at > 0) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(p[i * 2], p[i * 2 + 1]);
  return out.length > 1200 ? simplify(out, slack * 2) : out;
}

/** Draws one mark in sheet units. `share` below 1 draws only the first part of it, as if a hand were still moving. */
export function paint(c: CanvasRenderingContext2D, s: Stroke, colour: string, font: string, share = 1) {
  const p = s.p, w = s.t === "marker" ? MARKER[s.w - 1] : WIDTH[s.w - 1];
  c.save();
  c.strokeStyle = c.fillStyle = colour;
  c.lineWidth = w;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  if (s.t === "text") {
    c.globalAlpha = Math.min(1, share * 2);
    c.font = `600 ${textSize(s.w)}px ${font}`;
    c.textBaseline = "middle";
    c.fillText(s.text ?? "", p[0], p[1]);
  } else if (s.t === "pen" || s.t === "marker") {
    if (s.t === "marker") c.globalAlpha = 0.34;
    const n = Math.max(1, Math.ceil((p.length / 2) * share));
    if (n < 2) { c.arc(p[0], p[1], w / 2, 0, 7); c.fill(); }
    else {
      c.moveTo(p[0], p[1]);
      for (let i = 1; i < n - 1; i++) c.quadraticCurveTo(p[i * 2], p[i * 2 + 1], (p[i * 2] + p[i * 2 + 2]) / 2, (p[i * 2 + 1] + p[i * 2 + 3]) / 2);
      c.lineTo(p[n * 2 - 2], p[n * 2 - 1]);
      c.stroke();
    }
  } else {
    const [x, y] = p, X = x + (p[2] - x) * share, Y = y + (p[3] - y) * share;
    if (s.t === "box") c.roundRect(Math.min(x, X), Math.min(y, Y), Math.abs(X - x), Math.abs(Y - y), 14);
    else if (s.t === "circle") c.ellipse((x + X) / 2, (y + Y) / 2, Math.abs(X - x) / 2, Math.abs(Y - y) / 2, 0, 0, 7);
    else {
      c.moveTo(x, y); c.lineTo(X, Y);
      if (s.t === "arrow") {
        const a = Math.atan2(Y - y, X - x), head = Math.min(18 + w * 2.6, Math.hypot(X - x, Y - y));
        for (const side of [-0.5, 0.5]) { c.moveTo(X, Y); c.lineTo(X - Math.cos(a + side) * head, Y - Math.sin(a + side) * head); }
      }
    }
    c.stroke();
  }
  c.restore();
}

/** Points along a mark, close enough together to rub out against and to turn into grains. */
export function along(s: Stroke, gap = 12): [number, number][] {
  const [x, y, X, Y] = s.p, out: [number, number][] = [];
  let p = s.p;
  if (s.t === "text") p = [x, y, x + (s.text ?? "").length * textSize(s.w) * 0.52, y];
  if (s.t === "box") p = [x, y, X, y, X, Y, x, Y, x, y];
  if (s.t === "circle") p = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [(x + X) / 2 + (Math.cos(a) * Math.abs(X - x)) / 2, (y + Y) / 2 + (Math.sin(a) * Math.abs(Y - y)) / 2]; }).flat();
  if (p.length === 2) return [[x, y]];
  for (let i = 0; i + 3 < p.length; i += 2) {
    const n = Math.max(1, Math.ceil(Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) / gap));
    for (let k = 0; k < n; k++) out.push([p[i] + ((p[i + 2] - p[i]) * k) / n, p[i + 1] + ((p[i + 3] - p[i + 1]) * k) / n]);
  }
  out.push([p[p.length - 2], p[p.length - 1]]);
  return out;
}

export const touches = (s: Stroke, x: number, y: number, reach: number) => {
  const r = reach + (s.t === "text" ? textSize(s.w) / 2 : s.t === "marker" ? MARKER[s.w - 1] / 2 : WIDTH[s.w - 1] / 2);
  return along(s).some(([a, b]) => Math.hypot(a - x, b - y) < r);
};

/** The ink alone on white, small enough to send: base64 JPEG without the data: prefix. */
export function toJpeg(strokes: Stroke[]): string {
  const pad = document.createElement("canvas"), c = pad.getContext("2d")!;
  pad.width = 800; pad.height = 600;
  c.fillStyle = "#fff"; c.fillRect(0, 0, 800, 600);
  c.scale(800 / W, 600 / H);
  strokes.forEach((s) => paint(c, s, PRINT[s.c], "sans-serif"));
  return pad.toDataURL("image/jpeg", 0.82).split(",")[1];
}

/** Saves what a sheet shows, picture, labels and ink together, as a PNG. */
export function savePicture(sheet: HTMLElement, name: string) {
  const frame = sheet.getBoundingClientRect(), k = 1600 / frame.width, pad = document.createElement("canvas"), c = pad.getContext("2d")!;
  pad.width = 1600; pad.height = Math.round(frame.height * k);
  c.fillStyle = getComputedStyle(sheet.querySelector("[data-paper]") ?? document.body).backgroundColor;
  c.fillRect(0, 0, pad.width, pad.height);
  const at = (r: DOMRect): [number, number, number, number] => [(r.left - frame.left) * k, (r.top - frame.top) * k, r.width * k, r.height * k];
  const all = [...sheet.querySelectorAll("canvas")], ink = all.filter((e) => e.dataset.ink !== undefined);
  all.filter((e) => !ink.includes(e) && e.width).forEach((e) => c.drawImage(e, ...at(e.getBoundingClientRect())));
  sheet.querySelectorAll("img").forEach((e) => { // a photo of the notes, as large as it fits
    const [x, y, W, H] = at(e.getBoundingClientRect()), s = Math.min(W / e.naturalWidth, H / e.naturalHeight) || 0, w = e.naturalWidth * s, h = e.naturalHeight * s;
    c.drawImage(e, x + (W - w) / 2, y + (H - h) / 2, w, h);
  });
  const texts = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT), range = document.createRange();
  c.textBaseline = "middle";
  for (let n = texts.nextNode(); n; n = texts.nextNode()) {
    const el = n.parentElement!, style = getComputedStyle(el);
    if (el.closest(".sr-only") || style.visibility === "hidden") continue;
    for (const m of n.textContent!.matchAll(/\S+/g)) { // word by word, because the browser wrapped the lines
      range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
      const [x, y, w, h] = at(range.getBoundingClientRect());
      if (!w) continue;
      c.fillStyle = style.color;
      c.font = `${style.fontWeight} ${h * 0.8}px ${style.fontFamily}`;
      c.fillText(m[0], x, y + h / 2, w);
    }
  }
  ink.forEach((e) => c.drawImage(e, 0, 0, pad.width, pad.height));
  const a = document.createElement("a");
  a.href = pad.toDataURL("image/png");
  a.download = `${name.replace(/[^\p{L}\d]+/gu, "-").replace(/^-|-$/g, "") || "board"}.png`;
  a.click();
}
