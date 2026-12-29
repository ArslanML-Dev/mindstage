import { FRAG as SKIN_FRAG, meshOf, SKINS, STRIDE, VERT as SKIN_VERT, type Mesh, type Skin } from "./surface";

/**
 * Solid: the drawings in three dimensions. A model is a set of parts that can be turned, opened and looked into. Its
 * parts arrive as grains and settle into lit surfaces (surface.ts); before a model is understood it is only grains. Everything that moves (turning, opening, a beating heart, an orbit) is worked out per part, so the
 * grains themselves are uploaded once and phones stay smooth. Plain WebGL, no library.
 */
export type V3 = [number, number, number];
export type Two = [en: string, hi: string];
/** One grain from three evenly spread numbers: place, the way the surface faces, and how far along the part it sits. */
export type Shape = (u: number, v: number, w: number, i: number) => number[] | null;
export type Pose = { at?: V3; turn?: [axis: V3, angle: number]; size?: number };
export type SolidPart = {
  name: Two; fact: Two; colour: string; at: V3; shape: Shape; weight?: number;
  out?: V3;                                       // where the part goes when the model is opened
  cut?: boolean;                                  // sliced away when the model is opened
  flow?: [speed: number, repeats: number];        // a pulse of light running along the part
  wave?: 1 | 2;                                   // moves as a wave, up and down or side to side
  pose?: (t: number, lab: number) => Pose;        // its own movement
  tint?: (lab: number) => string;                 // a colour that depends on the slider
  skin?: Skin;                                    // what it is made of
  map?: string;                                   // a picture of its whole surface, from public/
  clear?: number;                                 // see-through: how solid it is, from 0 to 1
  near?: number;                                  // its size, for a part that is brought close when it is chosen
};
export type SolidModel = { id: string; parts: SolidPart[]; view?: [yaw: number, pitch: number]; size?: number; cutFrom?: V3;
  skin?: Skin; // what its parts are made of, unless they say otherwise
  night?: boolean; // in space: dark, and lit from the middle
  still?: boolean; // has a front worth looking at, so it sways instead of turning right round
};

export const MOST_PARTS = 12;
const VERT = `
attribute vec3 p; attribute vec3 n; attribute vec4 q;
uniform vec4 T[${MOST_PARTS}]; uniform vec4 R[${MOST_PARTS}]; uniform vec4 C[${MOST_PARTS}]; uniform vec4 F[${MOST_PARTS}];
uniform mat3 V; uniform vec4 cut; uniform vec4 frame; uniform vec4 now; uniform vec3 waves; uniform vec3 paper;
varying vec3 col;
vec3 spin(vec4 r, vec3 a) { return a + 2.0 * cross(r.xyz, cross(r.xyz, a) + r.w * a); }
void main() {
  int i = int(q.x + 0.5);
  vec4 f = F[i], c = C[i], pose = T[i];
  float t = now.x, k = now.y, s = q.y;
  vec3 a = p;
  if (f.w > 0.5) { float lift = s * waves.z * sin(a.x * waves.x - t * waves.y); if (f.w > 1.5) a.z += lift; else a.y += lift; }
  float gone = step(cut.w, dot(a, cut.xyz)) * f.x;
  a = spin(R[i], a * pose.w) + pose.xyz;
  // Scattered: a loose, slowly turning cloud with every colour mixed, that stays on its paper. Each grain sets off at its own moment.
  float g = clamp(k * 1.9 - q.z * 0.9, 0.0, 1.0); g = g * g * (3.0 - 2.0 * g);
  float an = q.w * 6.2832 + t * 0.03, up = 2.0 * fract(q.z * 13.7) - 1.0, rad = 1.12 * sqrt(fract(q.z * 7.13 + q.w * 3.7)) * sqrt(1.0 - up * up);
  vec3 far = vec3(cos(an) * rad, up * 0.95, sin(an) * rad);
  a = mix(far, a, g);
  a.xz += sin(g * 3.1416) * 0.35 * vec2(cos(an + g * 2.0), sin(an + g * 2.0));
  vec3 v = V * a, nv = V * spin(R[i], n);
  float z = frame.w - v.z;
  gl_Position = vec4(v.x * frame.x + now.z * z, v.y * frame.y + now.w * z, (z - frame.w + 4.0) / 8.0 * z * 2.0 - z, z);
  if (gone > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 0.0);
  float lit = (0.52 + 0.72 * max(dot(nv, normalize(vec3(-0.45, 0.7, 0.62))), 0.0)) * (1.0 - 0.5 * pow(1.0 - abs(nv.z), 3.0)); // inked darker at its edges, as a print is
  lit *= nv.z < -0.05 ? 0.6 : 1.0;                     // the inside of a shell is in shade
  lit = mix(0.9, lit, g) * mix(0.78, 1.08, clamp((v.z + 1.1) / 2.2, 0.0, 1.0));
  float beat = f.y > 0.0 ? pow(0.5 + 0.5 * cos(6.2832 * (s * f.z - t * f.y)), 14.0) : 0.0;
  col = c.rgb * lit + beat * (c.rgb * 0.7 + 0.3);
  col = mix(paper * (0.72 + 0.2 * lit), col, c.a);
  gl_PointSize = max(1.0, frame.z * (0.72 + 0.6 * q.w) * (1.0 + beat * 0.7) * mix(0.75, 1.0, c.a) / z);
}`;
const FRAG = `precision mediump float; varying vec3 col;
void main() { vec2 d = gl_PointCoord - 0.5; if (dot(d, d) > 0.25) discard; gl_FragColor = vec4(col, 1.0); }`;

/** A part's colour as ink: light colours are deepened until they show on paper. */
const inked = (c: V3): V3 => { const light = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15, k = Math.min(1, 0.6 / light), grey = light * k; return c.map((v) => Math.max(0, Math.min(1, grey + (v * k - grey) * 1.25))) as V3; };
const frac = (v: number) => v - Math.floor(v);
const noise = (i: number) => frac(Math.sin(i * 127.1 + 311.7) * 43758.5453);
const hex = (c: string): V3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as V3;
/** A part's colour as it is printed, for a key beside the model. */
export const inkOf = (colour: string) => `rgb(${inked(hex(colour)).map((v) => Math.round(v * 255)).join(" ")})`;
const norm = (v: number[]): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/** The i-th of a run of points spread evenly over a square (R2 sequence, nudged a little so no stripes show), and a third number. */
export const even = (i: number): [number, number, number] => { const j = 0.35 / Math.sqrt(i + 1); return [frac(0.5 + i * 0.7548776662 + (noise(i) - 0.5) * j), frac(0.5 + i * 0.569840291 + (noise(i + 0.71) - 0.5) * j), noise(i + 0.23)]; };

type Built = { data: Float32Array; n: number; from: number[] };
const built = new Map<string, Built>();
/** All grains of a model as one array: place, facing, and [part, how far along, two random numbers]. */
function grainsOf(model: SolidModel, count: number): Built {
  const key = `${model.id}/${count}`, had = built.get(key);
  if (had) return had;
  const total = model.parts.reduce((a, p) => a + (p.weight ?? 1), 0), data = new Float32Array(count * 10);
  let n = 0;
  const from: number[] = []; // where each part's grains begin
  model.parts.forEach((part, pi) => {
    from.push(n);
    const want = Math.floor((count * (part.weight ?? 1)) / total);
    for (let i = 0, got = 0; got < want && i < want * 6; i++) {
      const g = part.shape(...even(i), i);
      if (!g) continue;
      data.set([g[0], g[1], g[2], g[3], g[4], g[5], pi, g[6] ?? 0, noise(n), noise(n + 0.37)], n * 10);
      n++; got++;
    }
  });
  const out = { data, n, from: [...from, n] };
  if (built.size > 6) built.delete(built.keys().next().value!);
  built.set(key, out);
  return out;
}

/** Where a part's pointer ends. `on` is false while no bit of the part can be seen; `grain` changes when the pointer moves to another bit of it. */
export type Spot = { x: number; y: number; on: boolean; grain: number };
export type Labels = (spots: Spot[], settled: boolean) => void;
type Options = { count: number; paper: string; onLabels?: Labels; live?: boolean; shift?: V3 };

export class Solid {
  focus = -1; open = 0; lab = 0.5; clarity = 1; zoom = 1; spin = true; yaw = 0; pitch = 0; hidden = new Set<number>();
  shift: V3; // [x, y] of the model's middle, from -1 to 1, and how much of the shorter side it fills
  private gl: WebGLRenderingContext; private u: Record<string, WebGLUniformLocation | null> = {};
  private skin: { prog: WebGLProgram; u: Record<string, WebGLUniformLocation | null>; points: WebGLBuffer; order: WebGLBuffer } | null = null; private dots!: { prog: WebGLProgram; buffer: WebGLBuffer };
  private mesh: Mesh | null = null; private maps = new Map<string, WebGLTexture>(); private ready = new Set<string>(); private from: number[] = [];
  private model: SolidModel; private next: SolidModel | null = null; private n = 0;
  private now = { open: 0, k: 0.45, yaw: 0, pitch: 0, zoom: 1, dim: new Float32Array(MOST_PARTS).fill(1), clock: 0, eye: [0, 0, 0] as V3, close: 1 };
  private raf = 0; private last = 0; private seen = true; private dead = false; private still: MediaQueryList;
  private poses: { p: V3; r: [number, number, number, number]; s: number }[] = []; private V = new Float32Array(9); private f: number[] = [1, 1, 1, 5];
  private held: number[] = []; private looked = 0; // the grain each pointer ends on, and when that was last checked
  private stop: (() => void)[] = [];

  /** Throws when the browser has no WebGL; the caller shows a picture instead. */
  constructor(private canvas: HTMLCanvasElement, model: SolidModel, private o: Options) {
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: true });
    if (!gl) throw new Error("no WebGL");
    this.gl = gl; this.model = model; this.shift = o.shift ?? [0, 0, 0.86];
    this.still = matchMedia("(prefers-reduced-motion: reduce)");
    if (this.still.matches) { this.spin = false; this.now.k = 1; }
    this.setup();
    this.load(model);
    const size = new ResizeObserver(() => this.wake()); size.observe(canvas);
    const view = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; if (this.seen) this.wake(); }); view.observe(canvas);
    const lost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(this.raf); this.raf = 0; };
    const back = () => { this.setup(); this.load(this.model); this.wake(); };
    canvas.addEventListener("webglcontextlost", lost); canvas.addEventListener("webglcontextrestored", back);
    this.stop.push(() => size.disconnect(), () => view.disconnect(), () => canvas.removeEventListener("webglcontextlost", lost), () => canvas.removeEventListener("webglcontextrestored", back));
    this.wake();
  }

  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.stop.forEach((f) => f());
    // Browsers allow only a few WebGL canvases, so give this one back, unless React is only remounting it.
    setTimeout(() => { if (!this.canvas.isConnected) this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }, 500); }

  private program(vert: string, frag: string) {
    const { gl } = this, prog = gl.createProgram()!;
    for (const [kind, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(prog, s);
    }
    ["p", "n", "q"].forEach((name, i) => gl.bindAttribLocation(prog, i, name));
    gl.linkProgram(prog);
    const u: Record<string, WebGLUniformLocation | null> = {};
    for (let i = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const name = gl.getActiveUniform(prog, i)!.name.replace("[0]", ""); u[name] = gl.getUniformLocation(prog, name); }
    return { prog, u };
  }

  private setup() {
    const { gl } = this, dots = this.program(VERT, FRAG);
    this.u = dots.u; this.dots = { prog: dots.prog, buffer: gl.createBuffer()! };
    gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    [0, 1, 2].forEach((i) => gl.enableVertexAttribArray(i));
    this.maps.clear(); this.ready.clear(); this.skin = null;
    if (gl.getExtension("OES_element_index_uint")) try { this.skin = { ...this.program(SKIN_VERT, SKIN_FRAG), points: gl.createBuffer()!, order: gl.createBuffer()! }; } catch { /* a very old graphics chip: the grains alone still show the model */ }
  }

  /** The picture of a surface; until it has arrived the part shows its own colour. */
  private mapOf(src: string) {
    const { gl } = this, had = this.maps.get(src);
    if (had) return this.ready.has(src) ? had : null;
    const tex = gl.createTexture()!, img = new Image();
    this.maps.set(src, tex);
    img.onload = () => {
      if (this.dead || gl.isContextLost() || this.maps.get(src) !== tex) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      this.ready.add(src); this.wake();
      if (this.still.matches) this.draw();
    };
    img.src = src;
    return null;
  }

  set paper(c: string) { this.o.paper = c; this.wake(); }

  private load(model: SolidModel) {
    const { gl } = this, { data, n, from } = grainsOf(model, this.o.count);
    this.model = model; this.n = n; this.from = from; this.now.eye = [0, 0, 0]; this.now.close = 1; this.held = model.parts.map(() => -1); this.looked = 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dots.buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    if (this.skin) {
      this.mesh = meshOf(model);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.skin.points); gl.bufferData(gl.ARRAY_BUFFER, this.mesh.points, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.skin.order); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.mesh.order, gl.STATIC_DRAW);
    }
    [this.yaw, this.pitch] = model.view ?? [0.4, 0.2]; this.now.yaw = this.yaw - (this.still.matches ? 0 : 0.9); this.now.pitch = this.pitch;
  }

  /** The old model scatters, and the new one settles out of the same grains. */
  show(model: SolidModel) {
    if (model.id === (this.next ?? this.model).id) return;
    this.focus = -1; this.open = 0;
    if (this.still.matches) this.load(model); else this.next = model;
    this.wake();
  }

  turn(dx: number, dy: number) { this.yaw += dx; this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch + dy)); this.wake(); }

  /** Turn back to the side worth looking at, as when a model is cut open. */
  face() { if (!this.model.view) return; const full = Math.PI * 2; this.yaw = this.model.view[0] + Math.round((this.yaw - this.model.view[0]) / full) * full; this.pitch = this.model.view[1]; this.wake(); }

  wake() { if (!this.raf && this.seen && !this.dead) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }

  private tick = (at: number) => {
    this.raf = 0;
    if (this.dead || !this.canvas.isConnected) return;
    const passed = this.last ? (at - this.last) / 1000 : 0.016, dt = Math.min(0.05, passed), a = this.now, still = this.still.matches;
    this.last = at;
    const ease = (from: number, to: number, speed: number) => (still || Math.abs(to - from) < 0.0005 ? to : from + (to - from) * Math.min(1, dt * speed));
    if (!still) a.clock += dt;
    if (this.spin) this.yaw += dt * (this.model.still ? 0.13 * Math.cos(a.clock * 0.4) : 0.16);
    a.yaw = ease(a.yaw, this.yaw, 7); a.pitch = ease(a.pitch, this.pitch, 7); a.zoom = ease(a.zoom, this.zoom, 6); a.open = ease(a.open, this.open, 6);
    const goal = this.next ? 0.12 : this.clarity;
    const real = Math.min(0.5, passed); // a slow board draws few frames: the model still comes together in a second
    a.k += Math.max(-real * 1.5, Math.min(real * (this.clarity < 1 ? 0.5 : 1.1), goal - a.k));
    if (this.next && a.k <= 0.13) { this.load(this.next); this.next = null; }
    let busy = this.spin || !still || a.k !== goal || a.open !== this.open || a.yaw !== this.yaw || a.pitch !== this.pitch || a.zoom !== this.zoom;
    // A part that is small in a large place is brought to the middle, and followed there.
    const chosen = this.model.parts[this.focus], close = chosen?.near ? (0.42 / chosen.near) * (this.model.size ? 1 / this.model.size : 1) : 1, goto = (chosen?.near && chosen.pose?.(a.clock, this.lab).at) || [0, 0, 0];
    a.close = ease(a.close, close, 3.4); if (a.close !== close) busy = true;
    const lead = chosen?.near ? Math.min(1, dt * 3.4 + (still ? 1 : 0) + Math.max(0, 1 - Math.abs(Math.log(a.close / close)) * 1.2) * 0.3) : Math.min(1, dt * 3.4 + (still ? 1 : 0));
    a.eye = a.eye.map((v, i) => v + (goto[i] - v) * lead) as V3;
    if (Math.hypot(...a.eye.map((v, i) => goto[i] - v)) > 0.001) busy = true;
    this.model.parts.forEach((_, i) => { const to = this.focus < 0 || this.focus === i ? 1 : this.model.night ? 0.5 : 0.16; a.dim[i] = ease(a.dim[i], to, 8); if (a.dim[i] !== to) busy = true; });
    if (!busy) this.looked = 0;
    this.draw();
    if (busy && this.seen) this.raf = requestAnimationFrame(this.tick);
  };

  private draw() {
    const { gl, canvas, model, now, u } = this, w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h || gl.isContextLost()) return;
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    const [cy, sy, cp, sp] = [Math.cos(now.yaw), Math.sin(now.yaw), Math.cos(now.pitch), Math.sin(now.pitch)], V = this.V;
    V.set([cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]); // columns: turn about the upright axis, then tip toward the viewer
    const near = 5, side = Math.min(w, h * 1.05) * this.shift[2] * now.zoom * now.close * (model.size ?? 1), cx = this.shift[0], cyy = this.shift[1];
    this.f = [(side / w) * near, (side / h) * near, 0, near];
    const T: number[] = [], R: number[] = [], C: number[] = [], F: number[] = [], o = now.open * (2 - now.open);
    this.poses = model.parts.map((part, i) => {
      const pose = part.pose?.(now.clock, this.lab) ?? {}, at = pose.at ?? [0, 0, 0], out = part.out ?? [0, 0, 0], [ax, ang] = pose.turn ?? [[0, 1, 0] as V3, 0], s = Math.sin(ang / 2), e = norm(ax);
      const out3 = { p: at.map((v, j) => v + out[j] * o - now.eye[j]) as V3, r: [e[0] * s, e[1] * s, e[2] * s, Math.cos(ang / 2)] as [number, number, number, number], s: this.hidden.has(i) ? 0 : pose.size ?? 1 };
      T.push(...out3.p, out3.s); R.push(...out3.r); const own = hex(part.tint?.(this.lab) ?? part.colour); C.push(...(this.skin ? own : inked(own)), now.dim[i]);
      F.push(part.cut ? 1 : 0, part.flow?.[0] ?? 0, part.flow?.[1] ?? 0, part.wave ?? 0);
      return out3;
    });
    const face = norm(model.cutFrom ?? [0, 0, 1]);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const cut: [number, number, number, number] = [face[0], face[1], face[2], 1.35 - o * 1.35], frame = [this.f[0], this.f[1], Math.sqrt((side * side * d * d) / this.n / now.close ** 2) * near * 1.8, near] as const;
    const paper = hex(this.o.paper), waves: V3 = [4 + this.lab * 12, 2.4, 0.42], whole = this.skin && now.k > 0.995, { mesh, skin } = this;
    if (skin && mesh && now.k > 0.55) {
      const k = whole ? 1 : (now.k - 0.55) / 0.445, v = skin.u, of = (a: number[], i: number) => a.slice(i * 4, i * 4 + 4);
      gl.useProgram(skin.prog); gl.bindBuffer(gl.ARRAY_BUFFER, skin.points); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, skin.order);
      [0, 12, 24].forEach((off, i) => gl.vertexAttribPointer(i, 3, gl.FLOAT, false, STRIDE * 4, off));
      gl.uniformMatrix3fv(v.V, false, V); gl.uniform4f(v.cut, ...cut); gl.uniform4f(v.frame, ...frame); gl.uniform4f(v.now, now.clock, k, cx, cyy);
      gl.uniform3f(v.paper, ...paper); gl.uniform3f(v.waves, ...waves); gl.uniform1f(v.night, model.night ? 1 : 0); gl.uniform1i(v.chart, 0); gl.uniform3f(v.hub, -now.eye[0], -now.eye[1], -now.eye[2]);
      const seeThrough = (p: Mesh["patches"][number]) => model.parts[p.part].clear !== undefined || p.skin === "rings";
      for (const late of [false, true]) {
        if (late) { gl.enable(gl.BLEND); gl.depthMask(false); }
        for (const patch of mesh.patches) {
          if (seeThrough(patch) !== late || !this.poses[patch.part].s) continue;
          if (model.night && now.close > 2.2 && !model.parts[patch.part].near && this.focus !== patch.part) continue; // up close, the orbits would cut across the planet
          const i = patch.part, part = model.parts[i], map = part.map && patch.skin !== "rings" ? this.mapOf(part.map) : null;
          gl.uniform4fv(v.T, of(T, i)); gl.uniform4fv(v.R, of(R, i)); gl.uniform4fv(v.C, of(C, i)); gl.uniform4fv(v.F, of(F, i));
          gl.uniform1f(v.skin, SKINS[patch.skin]); gl.uniform1f(v.clear, part.clear ?? 1); gl.uniform1f(v.mapped, map ? 1 : 0);
          if (patch.skin === "rings") gl.uniform2f(v.ring, (part.near ?? 1) * 1.22, (part.near ?? 1) * 2.27);
          if (map) gl.bindTexture(gl.TEXTURE_2D, map);
          gl.drawElements(gl.TRIANGLES, patch.count, gl.UNSIGNED_INT, patch.first * 4);
        }
        if (late) { gl.disable(gl.BLEND); gl.depthMask(true); }
      }
    }
    gl.useProgram(this.dots.prog); gl.bindBuffer(gl.ARRAY_BUFFER, this.dots.buffer);
    ([[3, 0], [3, 12], [4, 24]] as const).forEach(([size, off], i) => gl.vertexAttribPointer(i, size, gl.FLOAT, false, 40, off));
    gl.uniform4fv(u.T, T); gl.uniform4fv(u.R, R); gl.uniform4fv(u.C, C); gl.uniform4fv(u.F, F); gl.uniformMatrix3fv(u.V, false, V);
    gl.uniform4f(u.cut, ...cut); gl.uniform4f(u.frame, ...frame); gl.uniform4f(u.now, now.clock, now.k, cx, cyy);
    gl.uniform3f(u.paper, ...paper); gl.uniform3f(u.waves, ...waves);
    if (!whole) gl.drawArrays(gl.POINTS, 0, this.n);
    else mesh!.bare.forEach((bare, i) => { if (bare) gl.drawArrays(gl.POINTS, this.from[i], this.from[i + 1] - this.from[i]); });
    if (!this.o.onLabels) return;
    const settled = now.k > 0.9;
    if (settled && performance.now() - this.looked > 120) { this.look(); this.looked = performance.now(); }
    this.o.onLabels(model.parts.map((p, i) => { const grain = this.held[i]; return { ...this.project(grain < 0 ? p.at : this.grain(grain), i), on: grain >= 0, grain }; }), settled);
  }

  /** Where a grain sits in its own part, with the part's wave added as the shader does. */
  private grain(i: number): V3 {
    const { data } = grainsOf(this.model, this.o.count), j = i * 10, a: V3 = [data[j], data[j + 1], data[j + 2]], wave = this.model.parts[data[j + 6]].wave;
    if (wave) a[wave] += data[j + 7] * 0.42 * Math.sin(a[0] * (4 + this.lab * 12) - this.now.clock * 2.4);
    return a;
  }

  /** Works out which part shows at each spot of the canvas, so that a pointer always ends on a bit of its own part that can be seen. */
  private look() {
    const { model, n } = this, { data } = grainsOf(model, this.o.count), w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const cell = Math.max(2.5, ((this.f[0] / this.f[3]) * w * 2.4) / Math.sqrt(n)), W = Math.ceil(w / cell), H = Math.ceil(h / cell); // a cell is about one grain wide
    const near = new Float32Array(W * H).fill(Infinity), who = new Int32Array(W * H).fill(-1), face = norm(model.cutFrom ?? [0, 0, 1]), o = this.now.open * (2 - this.now.open);
    // Every grain is placed here, many times a second, so each part's movement is first boiled down to one matrix.
    const moves = model.parts.map((_, i) => { const t = this.view([0, 0, 0], i); return [t, ...([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as V3[]).map((e) => this.view(e, i).map((v, k) => v - t[k]))]; });
    const cellOf = (s: { x: number; y: number }) => { const x = Math.floor(s.x / cell), y = Math.floor(s.y / cell); return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; };
    for (let i = 0; i < n; i++) {
      const j = i * 10, part = data[j + 6];
      if (!this.poses[part].s || (model.parts[part].cut && data[j] * face[0] + data[j + 1] * face[1] + data[j + 2] * face[2] > 1.35 - o * 1.35)) continue;
      const wave = model.parts[part].wave, [x, y, z] = wave ? this.grain(i) : [data[j], data[j + 1], data[j + 2]], [t, ex, ey, ez] = moves[part];
      const depth = this.f[3] - (t[2] + ex[2] * x + ey[2] * y + ez[2] * z);
      const px = Math.floor((((t[0] + ex[0] * x + ey[0] * y + ez[0] * z) * this.f[0]) / depth + 1 + this.shift[0]) * w / 2 / cell), py = Math.floor((1 - ((t[1] + ex[1] * x + ey[1] * y + ez[1] * z) * this.f[1]) / depth - this.shift[1]) * h / 2 / cell);
      if (px < 0 || py < 0 || px >= W || py >= H) continue;
      const c = py * W + px;
      if (depth < near[c]) { near[c] = depth; who[c] = i; }
    }
    const partAt = (c: number) => (who[c] < 0 ? -1 : data[who[c] * 10 + 6]);
    const around = (c: number, part: number, reach: number, others = 0) => { // cells that show the part, less some for each that shows another
      let sum = 0; const cx = c % W, cy = (c - cx) / W;
      for (let y = Math.max(0, cy - reach); y <= Math.min(H - 1, cy + reach); y++) for (let x = Math.max(0, cx - reach); x <= Math.min(W - 1, cx + reach); x++) { const p = partAt(y * W + x); if (p === part) sum++; else if (p >= 0) sum -= others; }
      return sum;
    };
    const best = model.parts.map(() => -Infinity), home = model.parts.map((p, i) => this.project(this.held[i] < 0 ? p.at : this.grain(this.held[i]), i)), found = model.parts.map(() => -1);
    const stays = this.held.map((i, part) => { if (i < 0) return false; const c = cellOf(this.project(this.grain(i), part)); return c >= 0 && around(c, part, 1) >= 4; });
    for (let c = 0; c < who.length; c++) {
      const part = partAt(c);
      if (part < 0 || stays[part] || around(c, part, 1) < 5) continue;
      const x = ((c % W) + 0.5) * cell, y = (Math.floor(c / W) + 0.5) * cell, score = around(c, part, 2, 1) - (Math.hypot(x - home[part].x, y - home[part].y) / Math.min(w, h)) * 60;
      if (score > best[part]) { best[part] = score; found[part] = who[c]; }
    }
    this.held = this.held.map((i, part) => (stays[part] ? i : found[part]));
  }

  /** Where a point of a part is on the canvas, in CSS pixels. */
  private project(a: V3, i: number) {
    const v = this.view(a, i), w = this.canvas.clientWidth, h = this.canvas.clientHeight, depth = this.f[3] - v[2];
    return { x: ((v[0] * this.f[0]) / depth + 1 + this.shift[0]) * w / 2, y: (1 - (v[1] * this.f[1]) / depth - this.shift[1]) * h / 2, depth };
  }

  /** A point of a part as the viewer sees it: right, up, toward. */
  private view(a: V3, i: number) {
    const { p, r, s } = this.poses[i], V = this.V, [x, y, z] = a.map((v) => v * s);
    const tx = 2 * (r[1] * z - r[2] * y), ty = 2 * (r[2] * x - r[0] * z), tz = 2 * (r[0] * y - r[1] * x);
    const q = [x + r[3] * tx + r[1] * tz - r[2] * ty + p[0], y + r[3] * ty + r[2] * tx - r[0] * tz + p[1], z + r[3] * tz + r[0] * ty - r[1] * tx + p[2]];
    return [0, 1, 2].map((j) => V[j] * q[0] + V[3 + j] * q[1] + V[6 + j] * q[2]);
  }

  /** The part under a finger or the mouse, or -1. */
  pick(x: number, y: number): number {
    const { data, n } = grainsOf(this.model, this.o.count), step = Math.max(1, Math.floor(n / 9000)), face = norm(this.model.cutFrom ?? [0, 0, 1]), o = this.now.open * (2 - this.now.open);
    let best = -1, near = Infinity;
    for (let i = 0; i < n; i += step) {
      const j = i * 10, part = data[j + 6], a: V3 = [data[j], data[j + 1], data[j + 2]];
      if (this.model.parts[part].cut && a[0] * face[0] + a[1] * face[1] + a[2] * face[2] > 1.35 - o * 1.35) continue;
      const s = this.project(a, part), far = Math.hypot(s.x - x, s.y - y);
      if (far < 16 && s.depth + far * 0.012 < near) { near = s.depth + far * 0.012; best = part; }
    }
    return best;
  }

  /** The current picture, for a poster. Only the canvas; the caller draws the words. */
  frame() { this.draw(); return this.canvas; }
}
