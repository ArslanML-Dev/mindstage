/**
 * The classroom behind the home page. It is one 3D room, rendered once for each light that falls on it: morning sun,
 * evening sun, night, a lamp over one desk, and the glow of the lesson itself. Light adds up, so the browser can mix the
 * five pictures into any hour of the day, and the lesson really lights the benches in its own colour.
 */
export const LIGHTS = ["morning", "idea", "evening", "night", "desk"] as const;
export type Light = (typeof LIGHTS)[number];
export type Mix = Record<Light, number>;

/** Each picture: its size, where the lesson floats, and the seats, all from 0 to 1 across and down. */
export const SHAPES = {
  wide: { ratio: 1760 / 1010, focus: [0.62, 0.55] as const, model: [0.6127, 0.4315] as const },
  tall: { ratio: 820 / 1480, focus: [0.5, 0.42] as const, model: [0.5, 0.4413] as const },
};
export type ShapeName = keyof typeof SHAPES;
export const shapeFor = (w: number, h: number): ShapeName => (w / h < 0.95 ? "tall" : "wide");

/** Every seat: across, down, and how large something on that desk looks. */
export const SEATS: Record<ShapeName, [number, number, number][]> = {
  wide: [[-0.126, 0.912, 1], [0.171, 0.912, 1], [0.959, 0.904, 1], [1.251, 0.904, 1], [0.147, 0.757, 0.78], [0.342, 0.757, 0.78], [0.845, 0.753, 0.78], [1.036, 0.753, 0.78], [0.272, 0.681, 0.62], [0.416, 0.681, 0.62], [0.791, 0.679, 0.62], [0.933, 0.679, 0.62], [0.346, 0.636, 0.52], [0.461, 0.636, 0.52], [0.753, 0.637, 0.52], [0.868, 0.637, 0.52], [0.388, 0.607, 0.45], [0.482, 0.607, 0.45], [0.734, 0.607, 0.45], [0.828, 0.607, 0.45]],
  tall: [[-0.821, 0.785, 1], [-0.256, 0.785, 1], [1.224, 0.785, 1], [1.788, 0.785, 1], [-0.363, 0.68, 0.78], [0.015, 0.68, 0.78], [1.006, 0.68, 0.78], [1.384, 0.68, 0.78], [-0.172, 0.628, 0.62], [0.115, 0.628, 0.62], [0.886, 0.629, 0.62], [1.174, 0.629, 0.62], [-0.032, 0.598, 0.52], [0.201, 0.598, 0.52], [0.794, 0.597, 0.52], [1.025, 0.597, 0.52], [0.049, 0.576, 0.45], [0.242, 0.576, 0.45], [0.746, 0.576, 0.45], [0.94, 0.576, 0.45]],
};

/** The part of the picture a screen shows: left, top, width, height. Going closer keeps the lesson where it was. */
function crop(name: ShapeName, w: number, h: number, zoom: number): [number, number, number, number] {
  const { ratio, focus, model } = SHAPES[name], wider = w / h > ratio, size = [wider ? 1 : w / h / ratio, wider ? ratio / (w / h) : 1];
  const from = size.map((s, i) => Math.max(0, Math.min(1 - s, focus[i] - s / 2)));
  const near = size.map((s, i) => Math.max(0, Math.min(1 - s / zoom, model[i] - (model[i] - from[i]) / zoom)));
  return [near[0], near[1], size[0] / zoom, size[1] / zoom];
}
/** Where a point of the picture lands on the screen, from 0 to 1. */
export function onScreen([x, y]: readonly number[], name: ShapeName, w: number, h: number, zoom = 1): [number, number] {
  const c = crop(name, w, h, zoom);
  return [(x - c[0]) / c[2], (y - c[1]) / c[3]];
}

const VERT = "attribute vec2 p;varying vec2 q;void main(){q=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
const FRAG = `precision mediump float;varying vec2 q;uniform vec4 crop;uniform vec3 tint;uniform vec3 halo;uniform float w[5];
uniform sampler2D a,b,c,d,e;
vec3 lit(sampler2D s,vec2 u){vec3 x=texture2D(s,u).rgb;return x*x;}
void main(){vec2 u=crop.xy+q*crop.zw;
  vec3 x=lit(a,u)*w[0]+lit(b,u)*w[1]*tint+lit(c,u)*w[2]+lit(d,u)*w[3]+lit(e,u)*w[4];
  float r=length((q-halo.xy)*vec2(halo.z,1.));x+=tint*w[1]*(.16*exp(-r*r*14.)+.05*exp(-r*r*3.));
  gl_FragColor=vec4(sqrt(x/(1.+x*.22)),1.);}`;

const load = (src: string) => new Promise<HTMLImageElement>((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = fail; i.src = src; });
type Goal = { mix: Mix; tint: [number, number, number]; zoom: number };

/** Draws the room. `aim` says which light it should have; it eases there, and stops drawing once it has arrived. */
export class Room {
  private gl: WebGLRenderingContext; private at: Record<string, WebGLUniformLocation | null> = {}; private raf = 0; private last = 0; private ready = false; private dead = false; private shape: ShapeName | "" = "";
  private now: Goal; private size: ResizeObserver;

  /** Throws when the browser has no WebGL; the page then keeps its still picture. */
  constructor(private canvas: HTMLCanvasElement, private goal: Goal, private still: boolean) {
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
    if (!gl) throw new Error("no WebGL");
    this.gl = gl; this.now = { mix: { ...goal.mix }, tint: [...goal.tint], zoom: goal.zoom };
    const prog = gl.createProgram()!;
    for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("shader");
    gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    ["crop", "tint", "halo", "w", "a", "b", "c", "d", "e"].forEach((n) => { this.at[n] = gl.getUniformLocation(prog, n); });
    ["a", "b", "c", "d", "e"].forEach((n, i) => gl.uniform1i(this.at[n], i));
    this.size = new ResizeObserver(() => { void this.fetch(); this.wake(); }); this.size.observe(canvas);
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.size.disconnect(); setTimeout(() => { if (!this.canvas.isConnected) this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }, 500); }
  aim(goal: Goal) { this.goal = goal; this.wake(); }

  /** The first two lights come first, so the room can open; the rest of the day follows. */
  private async fetch() {
    const name = shapeFor(this.canvas.clientWidth, this.canvas.clientHeight);
    if (name === this.shape) return;
    this.shape = name;
    const put = async (light: Light) => {
      const img = await load(`/room/${name}-${light}.webp`), { gl } = this;
      if (this.dead || this.shape !== name) return;
      gl.activeTexture(gl.TEXTURE0 + LIGHTS.indexOf(light)); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    };
    try {
      await Promise.all([put("morning"), put("idea")]);
      if (this.dead) return;
      this.ready = true; this.canvas.dataset.on = "1"; this.wake();
      await Promise.all((["evening", "night", "desk"] as const).map(put)); this.wake();
    } catch { /* offline: the still picture stays */ }
  }
  private wake() { if (!this.raf && !this.dead && this.ready) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private tick = (t: number) => {
    this.raf = 0;
    if (this.dead) return;
    const dt = this.last ? Math.min(0.05, (t - this.last) / 1000) : 0.016, n = this.now, g = this.goal; this.last = t;
    let busy = false;
    const ease = (from: number, to: number) => { if (this.still || Math.abs(to - from) < 0.002) return to; busy = true; return from + (to - from) * (1 - Math.exp(-dt * 3.2)); };
    for (const k of LIGHTS) n.mix[k] = ease(n.mix[k], g.mix[k]);
    n.tint = n.tint.map((v, i) => ease(v, g.tint[i])) as Goal["tint"]; n.zoom = ease(n.zoom, g.zoom);
    this.draw();
    if (busy) this.raf = requestAnimationFrame(this.tick);
  };
  private draw() {
    const { gl, canvas, now } = this, w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 1.5);
    if (!w || !h || !this.shape) return;
    const W = Math.round(w * d), H = Math.round(h * d);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const c = crop(this.shape, w, h, now.zoom), [x, y] = onScreen(SHAPES[this.shape].model, this.shape, w, h, now.zoom);
    gl.viewport(0, 0, W, H);
    gl.uniform4f(this.at.crop, ...c); gl.uniform3f(this.at.halo, x, y, w / h); gl.uniform3f(this.at.tint, ...now.tint);
    gl.uniform1fv(this.at.w, LIGHTS.map((k) => now.mix[k])); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/** The colour a model throws on the room: its parts together, made light enough to see by. */
export function lightOf(colours: string[]): [number, number, number] {
  const sum = [0, 0, 0];
  for (const c of colours) [1, 3, 5].forEach((i, k) => { sum[k] += (parseInt(c.slice(i, i + 2), 16) / 255) ** 2; });
  const top = Math.max(...sum) || 1;
  return sum.map((v) => 0.62 + 0.38 * (v / top)) as [number, number, number];
}
