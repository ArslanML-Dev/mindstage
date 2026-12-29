/**
 * Grains: one drawing system for the whole product. A figure is a list of parts drawn on a sheet 100 wide, where
 * opacity means how densely grains settle. Clarity 0 is a mixed, scattered cloud; at 1 every grain is in place and the
 * grains close up into solid, softly lit shapes.
 */
export type Pigment = "ink" | "haldi" | "mor" | "rani" | "jamun" | "patta";
export type Pen = CanvasRenderingContext2D;
export type Part = { name: string; colour: Pigment; weight?: number; /** the part it arrives with, when a picture is built up */ after?: number; draw: (c: Pen) => void };
/** h: height of the sheet (width is always 100). cut: parts in front clear the grains behind them. */
export type Figure = { id: string; h: number; parts: Part[]; cut?: boolean };

const TAU = Math.PI * 2, RES = 256, MOST = 16000;
export const rand = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const smooth = (v: number) => { const k = v < 0 ? 0 : v > 1 ? 1 : v; return k * k * (3 - 2 * k); };

type Settled = { x: Float32Array; y: Float32Array; part: Uint8Array; colours: Pigment[]; turn: number[] };
type Kit = { hilbert: Uint32Array; r1: Float32Array; r2: Float32Array; r3: Float32Array; pen: Pen; probe: HTMLElement; still: MediaQueryList };
let kit: Kit | null = null;
let palette = {} as Record<Pigment, string>;
const live = new Set<Grains>();

function readPalette() {
  for (const c of ["ink", "haldi", "mor", "rani", "jamun", "patta"] as Pigment[]) {
    kit!.probe.style.color = `var(--g-${c})`;
    palette[c] = getComputedStyle(kit!.probe).color;
  }
}

/** Built once, on the first drawing in this browser. */
function tools(): Kit {
  if (kit) return kit;
  // A Hilbert curve visits neighbouring pixels in turn, so evenly spaced samples along it spread like hand stippling.
  const hilbert = new Uint32Array(RES * RES);
  for (let d = 0; d < RES * RES; d++) {
    let x = 0, y = 0, t = d;
    for (let s = 1; s < RES; s *= 2) {
      const rx = 1 & (t / 2), ry = 1 & (t ^ rx);
      if (!ry) { if (rx) { x = s - 1 - x; y = s - 1 - y; } [x, y] = [y, x]; }
      x += s * rx; y += s * ry; t = Math.floor(t / 4);
    }
    hilbert[d] = y * RES + x;
  }
  const r = (salt: number) => Float32Array.from({ length: MOST }, (_, i) => rand(i + salt));
  const pad = document.createElement("canvas");
  pad.width = pad.height = RES;
  const probe = document.createElement("i");
  probe.hidden = true;
  document.body.append(probe);
  kit = { hilbert, r1: r(9), r2: r(77), r3: r(191), pen: pad.getContext("2d", { willReadFrequently: true })!, probe, still: matchMedia("(prefers-reduced-motion: reduce)") };
  readPalette();
  const recolour = () => { readPalette(); live.forEach((g) => g.wake()); };
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolour);
  new MutationObserver(recolour).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return kit;
}

/** How densely each part covers the sheet, on a RES x RES raster. */
export function densities(figure: Figure): Float32Array[] {
  const { pen } = tools(), scale = RES / Math.max(100, figure.h);
  const maps = figure.parts.map((p) => {
    pen.save();
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.globalAlpha = 1; pen.globalCompositeOperation = "source-over";
    pen.clearRect(0, 0, RES, RES); pen.scale(scale, scale);
    pen.fillStyle = pen.strokeStyle = "#000"; pen.lineCap = pen.lineJoin = "round";
    p.draw(pen);
    const a = pen.getImageData(0, 0, RES, RES).data, w = new Float32Array(RES * RES);
    pen.restore();
    for (let i = 0; i < w.length; i++) w[i] = a[i * 4 + 3] / 255;
    return w;
  });
  if (figure.cut) {
    const cover = new Float32Array(RES * RES);
    for (let m = maps.length - 1; m >= 0; m--) for (let i = 0; i < cover.length; i++) {
      const own = maps[m][i];
      maps[m][i] = own * (1 - cover[i]);
      if (own) cover[i] = Math.min(1, cover[i] + own * 1.6);
    }
  }
  return maps;
}

const reliefs = new Map<string, HTMLCanvasElement[]>();
/** Each part as a solid shape with light falling on it from the top left, `side` pixels wide. */
function relief(figure: Figure, side: number): HTMLCanvasElement[] {
  const key = `${figure.id}/${side}/${figure.parts.map((p) => palette[p.colour]).join()}`, had = reliefs.get(key);
  if (had) return had;
  const w = side, h = Math.round((side * figure.h) / 100), reach = Math.max(2, Math.round(side * 0.011)), out = figure.parts.map((p) => {
    const pad = document.createElement("canvas"), c = pad.getContext("2d", { willReadFrequently: true })!;
    pad.width = w; pad.height = h;
    c.scale(side / 100, side / 100);
    c.fillStyle = c.strokeStyle = "#000"; c.lineCap = c.lineJoin = "round";
    c.save(); p.draw(c); c.restore();
    c.fillStyle = palette[p.colour];
    const hex = String(c.fillStyle), rgb = hex[0] === "#" ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) : (hex.match(/[\d.]+/g) ?? ["90", "90", "90"]).slice(0, 3).map(Number), grey = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11; // a large solid shape is calmer than its grains
    rgb.forEach((v, i) => { rgb[i] = v + (grey * 1.06 - v) * 0.24; });
    const image = c.getImageData(0, 0, w, h), px = image.data, n = w * h, cover = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = px[i * 4 + 3] / 255; cover[i] = a < 0.17 ? a : Math.min(1, a / 0.26); }
    // how high the shape stands: its cover, blurred twice, so that edges round off
    let from: Float32Array = cover;
    for (let pass = 0; pass < 2; pass++) for (const [step, line, many, len] of [[1, w, h, w], [w, 1, w, h]]) {
      const to = new Float32Array(n), span = reach * 2 + 1;
      for (let k = 0; k < many; k++) {
        const base = k * line; let sum = 0;
        for (let j = -reach; j <= reach; j++) sum += j >= 0 && j < len ? from[base + j * step] : 0;
        for (let j = 0; j < len; j++) { to[base + j * step] = sum / span; if (j + reach + 1 < len) sum += from[base + (j + reach + 1) * step]; if (j - reach >= 0) sum -= from[base + (j - reach) * step]; }
      }
      from = to;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, a = cover[i];
      if (!a) continue;
      const gx = ((from[y * w + Math.min(w - 1, x + 1)] - from[y * w + Math.max(0, x - 1)]) / 2) * reach, gy = ((from[Math.min(h - 1, y + 1) * w + x] - from[Math.max(0, y - 1) * w + x]) / 2) * reach;
      const lit = (gx * 0.6 + gy * 0.8) * 1.5, own = px[i * 4 + 3] / 255, light = 0.99 + lit * 0.62 + (0.62 - own) * 0.3, shine = Math.max(0, lit - 0.34) * 190;
      for (let j = 0; j < 3; j++) px[i * 4 + j] = rgb[j] * light + shine;
      px[i * 4 + 3] = a * 255;
    }
    c.putImageData(image, 0, 0);
    return pad;
  });
  if (reliefs.size > 14) reliefs.delete(reliefs.keys().next().value!);
  reliefs.set(key, out);
  return out;
}

const cache = new Map<string, Settled>();
/** Turn a figure into n target points and the part each grain belongs to. */
function settle(figure: Figure, n: number): Settled {
  const key = `${figure.id}/${n}`, had = cache.get(key);
  if (had) return had;
  const { hilbert } = tools(), maps = densities(figure), unit = Math.max(100, figure.h) / RES;
  const sums = maps.map((w) => w.reduce((a, b) => a + b, 0));
  // Small parts get more than their share of grains, or they would be too faint to read.
  const share = sums.map((s, i) => (figure.cut ? Math.pow(s, 0.72) : s) * (figure.parts[i].weight ?? 1));
  const total = share.reduce((a, b) => a + b, 0) || 1;
  const x = new Float32Array(n), y = new Float32Array(n), part = new Uint8Array(n);
  let i = 0;
  maps.forEach((w, pi) => {
    const count = pi === maps.length - 1 ? n - i : Math.min(n - i, Math.round((n * share[pi]) / total));
    const step = sums[pi] / count;
    let run = 0, next = step / 2, left = count;
    for (let h = 0; h < hilbert.length && left > 0 && sums[pi]; h++) {
      const px = hilbert[h];
      run += w[px];
      while (run >= next && left > 0) {
        x[i] = ((px % RES) + rand(i)) * unit; y[i] = (Math.floor(px / RES) + rand(i + 0.5)) * unit;
        part[i++] = pi; left--; next += step;
      }
    }
    while (left-- > 0) { x[i] = i ? x[i - 1] : 50; y[i] = i ? y[i - 1] : figure.h / 2; part[i++] = pi; }
  });
  const out = { x, y, part, colours: figure.parts.map((p) => p.colour), turn: figure.parts.map((p, k) => p.after ?? k) };
  if (cache.size > 80) cache.delete(cache.keys().next().value!);
  cache.set(key, out);
  return out;
}

export type Frame = [left: number, top: number, width: number];
type Options = { figure: Figure; count: number; start: number; live?: boolean; size?: number; box?: (w: number, h: number) => Frame };

/** Draws one figure on one canvas, and moves its grains when the figure, clarity or chosen part changes. */
export class Grains {
  focus = -1;
  limit: number | null = null; // grains right of this x fall to the bottom (the slider's curve)
  upto = Infinity; // the last part built so far; later ones are not drawn yet
  box?: Options["box"];
  private grown = 0; private firm = 0; // how far the grains have closed up into solid shapes
  private ctx: Pen; private k = tools();
  private now: number; private goal: number; private speed = 1.1;
  private morph = 1; private dim = 0; private push = 0;
  private pointer: [number, number] | null = null; private at: [number, number] = [0, 0];
  private from: Settled; private to: Settled; private figure: Figure;
  private w = 0; private h = 0; private d = 1; private raf = 0; private last = 0; private seen = true;
  private stop: (() => void)[] = [];

  constructor(private canvas: HTMLCanvasElement, private o: Options) {
    this.ctx = canvas.getContext("2d")!;
    this.box = o.box;
    this.figure = o.figure;
    this.now = this.goal = this.k.still.matches ? 1 : o.start;
    this.from = this.to = settle(o.figure, o.count);
    const size = new ResizeObserver(() => { this.resize(); this.wake(); });
    size.observe(canvas);
    const view = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; if (this.seen) this.wake(); });
    view.observe(canvas);
    this.stop.push(() => size.disconnect(), () => view.disconnect());
    if (o.live) {
      const move = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); this.pointer = [e.clientX - r.left, e.clientY - r.top]; this.wake(); };
      const leave = () => { this.pointer = null; this.wake(); };
      canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerleave", leave);
      this.stop.push(() => canvas.removeEventListener("pointermove", move), () => canvas.removeEventListener("pointerleave", leave));
    }
    live.add(this);
    this.resize();
    this.wake();
  }

  destroy() { cancelAnimationFrame(this.raf); this.raf = -1; this.stop.forEach((f) => f()); live.delete(this); }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return;
    if (this.canvas.width !== Math.round(w * d) || this.canvas.height !== Math.round(h * d)) { this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d); }
    this.w = w; this.h = h; this.d = d;
  }

  show(figure: Figure) {
    if (figure.id === this.figure.id) return;
    this.from = this.morph > 0.5 ? this.to : this.from;
    this.to = settle(figure, this.o.count);
    this.figure = figure;
    this.morph = this.k.still.matches ? 1 : 0;
    this.wake();
  }

  clear(k: number, speed = 1.1) { this.goal = k; this.speed = speed; if (this.k.still.matches) this.now = k; this.wake(); }

  wake() { if (!this.raf && this.seen) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }

  private tick = (t: number) => {
    this.raf = 0;
    if (!this.w || !this.canvas.isConnected) return;
    const dt = this.last ? Math.min(0.05, (t - this.last) / 1000) : 0.016, step = dt * this.speed;
    this.last = t;
    const lit = this.focus >= 0 ? 1 : 0, still = this.k.still.matches;
    this.now += Math.max(-step, Math.min(step, this.goal - this.now));
    this.morph = Math.min(1, this.morph + dt / 1.5);
    this.dim += still ? lit - this.dim : (lit - this.dim) * Math.min(1, dt * 9);
    const whole = this.morph >= 1 && this.now > 0.995;
    this.firm = whole ? (still ? 1 : Math.min(1, this.firm + dt * 2.4)) : Math.max(0, this.firm - dt * 5);
    const built = Math.min(this.upto + 1, this.figure.parts.length);
    this.grown = still || built < this.grown ? built : Math.min(built, this.grown + step * Math.max(0.8, built - this.grown));
    this.push += ((this.pointer ? 1 : 0) - this.push) * Math.min(1, dt * 7);
    if (this.pointer) this.at = this.pointer;
    this.draw(t / 1000);
    const busy = (whole ? this.firm < 1 : this.firm > 0) || this.grown < built || Math.abs(this.now - this.goal) > 0.001 || this.morph < 1 || (this.push > 0.01 && this.push < 0.99)
      || Math.abs(this.dim - lit) > 0.01 || (this.o.live && this.now < 0.98 && !still);
    if (busy && this.seen) this.raf = requestAnimationFrame(this.tick);
  };

  private draw(t: number) {
    const { ctx, from, to, w, h, d, morph, dim, focus, limit, figure } = this, { r1, r2, r3 } = this.k, n = this.o.count;
    const tall = figure.h / 100;
    const [ox, oy, side] = this.box ? this.box(w, h) : ((s: number): Frame => [(w - s) / 2, (h - s * tall) / 2, s])(Math.min(w, h / tall));
    const u = side / 100, s = Math.max(1.15, Math.min(3.4, Math.sqrt((side * side * tall) / n) * 0.3)) * (this.o.size ?? 1), r = Math.max(46, side * 0.13);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, w, h);
    let style = "", alpha = -1;
    const drawn = figure.parts.map((_, p) => (this.upto === Infinity ? 1 : Math.max(0, Math.min(1, this.grown - to.turn[p]))));
    const solid = drawn.map((v) => this.firm * Math.max(0, v * 5 - 4)), closed = solid.every((v, p) => v >= 1 || !drawn[p]);
    if (this.firm) {
      const layers = relief(figure, Math.max(60, Math.min(1100, Math.round((side * d) / 20) * 20)));
      layers.forEach((layer, p) => {
        const a = solid[p] * (1 - dim * (focus === p ? 0 : 0.82));
        if (!a) return;
        const cut = limit !== null && p === 0 ? Math.max(0, Math.min(1, limit / 100)) : 1;
        ctx.globalAlpha = a;
        if (cut) ctx.drawImage(layer, 0, 0, layer.width * cut, layer.height, ox, oy, side * cut, side * tall);
        if (cut < 1) { ctx.globalAlpha = a * 0.14; ctx.drawImage(layer, ox, oy, side, side * tall); }
      });
      ctx.globalAlpha = 1;
      if (closed) return;
    }
    for (let i = 0; i < n; i++) {
      const a = r1[i], b = r2[i], c = r3[i];
      const here = this.upto === Infinity ? 1 : Math.min(1, this.grown - to.turn[to.part[i]]);
      if (here <= 0 || solid[to.part[i]] >= 1) continue;
      const now = Math.min(this.now, here);
      // the figure, on its way from the last one
      const m = smooth(morph * 1.7 - a * 0.7), arc = Math.sin(m * Math.PI);
      let x = from.x[i] + (to.x[i] - from.x[i]) * m + arc * (b - 0.5) * 26, y = from.y[i] + (to.y[i] - from.y[i]) * m + arc * (c - 0.5) * 26;
      if (limit !== null && to.part[i] === 0) y += (figure.h - 3 + b * 2.4 - y) * smooth((x - limit) / 3);
      // scattered: a loose, slowly turning cloud with every colour mixed
      const k = smooth(now * 2.6 - a * 1.6);
      if (k < 1) {
        const q = b * TAU + (this.o.live ? t * 0.05 * (1 + c) : 0), rad = Math.sqrt(c) * 43 + Math.sin(q * 3 + a * 5) * 4;
        x = x * k + (50 + Math.cos(q) * rad * 1.08) * (1 - k); y = y * k + (50 + Math.sin(q) * rad * 0.92) * tall * (1 - k);
      }
      let X = ox + x * u, Y = oy + y * u;
      if (this.push > 0.01) {
        const dx = X - this.at[0], dy = Y - this.at[1], dist = Math.sqrt(dx * dx + dy * dy) || 1;
        if (dist < r) { const f = (1 - dist / r) ** 2 * r * 0.6 * this.push * (0.5 + a); X += (dx / dist) * f; Y += (dy / dist) * f; }
      }
      const src = m < 0.5 ? from : to, col = palette[src.colours[src.part[i]]], al = (1 - dim * (focus === src.part[i] ? 0 : 0.84)) * Math.min(1, here * 3) * (1 - solid[to.part[i]]);
      if (col !== style) ctx.fillStyle = style = col;
      if (al !== alpha) ctx.globalAlpha = alpha = al;
      const z = s * (0.75 + c * 0.6);
      ctx.fillRect(X - z / 2, Y - z / 2, z, z);
    }
    ctx.globalAlpha = 1;
  }
}
