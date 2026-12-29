/**
 * Grains: one drawing system for the whole product. A figure is a list of parts drawn on a sheet 100 wide, where
 * opacity means how densely grains settle. Clarity 0 is a mixed, scattered cloud; 1 is every grain in place.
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
  private grown = 0;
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
    const built = Math.min(this.upto + 1, this.figure.parts.length);
    this.grown = still || built < this.grown ? built : Math.min(built, this.grown + step * Math.max(0.8, built - this.grown));
    this.push += ((this.pointer ? 1 : 0) - this.push) * Math.min(1, dt * 7);
    if (this.pointer) this.at = this.pointer;
    this.draw(t / 1000);
    const busy = this.grown < built || Math.abs(this.now - this.goal) > 0.001 || this.morph < 1 || (this.push > 0.01 && this.push < 0.99)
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
    for (let i = 0; i < n; i++) {
      const a = r1[i], b = r2[i], c = r3[i];
      const here = this.upto === Infinity ? 1 : Math.min(1, this.grown - to.turn[to.part[i]]);
      if (here <= 0) continue;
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
      const src = m < 0.5 ? from : to, col = palette[src.colours[src.part[i]]], al = (1 - dim * (focus === src.part[i] ? 0 : 0.84)) * Math.min(1, here * 3);
      if (col !== style) ctx.fillStyle = style = col;
      if (al !== alpha) ctx.globalAlpha = alpha = al;
      const z = s * (0.75 + c * 0.6);
      ctx.fillRect(X - z / 2, Y - z / 2, z, z);
    }
    ctx.globalAlpha = 1;
  }
}
