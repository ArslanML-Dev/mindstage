import type { Shape, SolidModel, V3 } from "./solid";

/**
 * Surfaces: the same shapes the grains are scattered on, joined up into smooth skins and lit for every pixel, with a
 * material that says what the thing is made of. A part without a skin (a belt of rocks) stays grains.
 */
export const SKINS = { plain: 0, tissue: 1, metal: 2, rock: 3, lava: 4, glass: 5, planet: 6, star: 7, rings: 8, smoke: 9, glow: 10 } as const;
export type Skin = keyof typeof SKINS;
/** How a shape becomes a skin: how finely it is divided, the shapes it is joined from, or "loose" when it has no skin. */
export type Weave = { grid?: [along: number, round: number]; of?: Shape[]; faces?: number[]; loose?: boolean; skin?: Skin };
export const weave = (shape: Shape, how: Weave): Shape => Object.assign(shape, { weave: { ...weaveOf(shape), ...how } });
export const weaveOf = (shape: Shape): Weave => (shape as Shape & { weave?: Weave }).weave ?? {};

export type Patch = { part: number; skin: Skin; first: number; count: number };
export type Mesh = { points: Float32Array; order: Uint32Array; patches: Patch[]; bare: boolean[] };
export const STRIDE = 9; // place, facing, how far along, and where it is on a map

const flat = (shape: Shape): Shape[] => { const w = weaveOf(shape); return w.loose ? [] : w.of ? w.of.flatMap(flat) : [shape]; };

const made = new Map<string, Mesh>();
export function meshOf(model: SolidModel): Mesh {
  const had = made.get(model.id);
  if (had) return had;
  const points: number[] = [], order: number[] = [], patches: Patch[] = [];
  const bare = model.parts.map((part, pi) => {
    const pieces = flat(part.shape), kinds = [...new Set(pieces.map((s) => weaveOf(s).skin ?? part.skin ?? model.skin ?? "plain"))];
    for (const skin of kinds) {
      const first = order.length;
      for (const shape of pieces) if ((weaveOf(shape).skin ?? part.skin ?? model.skin ?? "plain") === skin) for (const w of weaveOf(shape).faces ?? [0.5]) sew(shape, w, points, order);
      if (order.length > first) patches.push({ part: pi, skin, first, count: order.length - first });
    }
    return !pieces.length;
  });
  const out = { points: new Float32Array(points), order: new Uint32Array(order), patches, bare };
  if (made.size > 5) made.delete(made.keys().next().value!);
  made.set(model.id, out);
  return out;
}

function sew(shape: Shape, w: number, points: number[], order: number[]) {
  const [nu, nv] = weaveOf(shape).grid ?? [36, 64], at = new Map<number, number>();
  const see = (u: number, v: number) => shape(Math.min(1, Math.max(0, u)), v, w, 0);
  const put = (u: number, v: number): number => {
    const g = see(u, v)!, n: V3 = [g[3], g[4], g[5]], e = 0.002, a = see(u > 0.5 ? u - e : u + e, v), b = see(u, v + e); // the way it really faces, bumps and all
    if (a && b) {
      const k = u > 0.5 ? -1 : 1, p = [0, 1, 2].map((i) => (a[i] - g[i]) * k), q = [0, 1, 2].map((i) => b[i] - g[i]);
      const c = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = Math.hypot(c[0], c[1], c[2]);
      if (l > 1e-9) { const s = (c[0] * n[0] + c[1] * n[1] + c[2] * n[2] < 0 ? -1 : 1) / l; n[0] = c[0] * s; n[1] = c[1] * s; n[2] = c[2] * s; }
    }
    points.push(g[0], g[1], g[2], n[0], n[1], n[2], g[6] ?? 0, 1 - v, u);
    return points.length / STRIDE - 1;
  };
  const corner = (i: number, j: number) => { const key = i * (nv + 1) + j; let k = at.get(key); if (k === undefined) { k = see(i / nu, j / nv) ? put(i / nu, j / nv) : -1; at.set(key, k); } return k; };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const ring = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], face: number[] = [];
    ring.forEach(([a, b], k) => {
      const [c, d] = ring[(k + 1) % 4], here = corner(a, b), next = corner(c, d);
      if (here >= 0) face.push(here);
      if (here >= 0 === next >= 0) return;
      let [yes, no] = here >= 0 ? [[a, b], [c, d]] : [[c, d], [a, b]]; // the edge of the shape runs between these two: close in on it
      for (let t = 0; t < 9; t++) { const m = [(yes[0] + no[0]) / 2, (yes[1] + no[1]) / 2]; if (see(m[0] / nu, m[1] / nv)) yes = m; else no = m; }
      face.push(put(yes[0] / nu, yes[1] / nv));
    });
    for (let k = 2; k < face.length; k++) order.push(face[0], face[k - 1], face[k]);
  }
}

export const VERT = `
attribute vec3 p; attribute vec3 n; attribute vec3 q;
uniform vec4 T, R, F; uniform mat3 V; uniform vec4 frame, now; uniform vec3 waves;
varying vec3 at, facing, seen, body; varying float far; varying vec2 map;
vec3 spin(vec4 r, vec3 a) { return a + 2.0 * cross(r.xyz, cross(r.xyz, a) + r.w * a); }
void main() {
  vec3 a = p; body = p; far = q.x; map = q.yz;
  if (F.w > 0.5) { float lift = q.x * waves.z * sin(a.x * waves.x - now.x * waves.y); if (F.w > 1.5) a.z += lift; else a.y += lift; }
  at = spin(R, a * T.w) + T.xyz;
  vec3 v = V * at; facing = V * spin(R, n); seen = v;
  float z = frame.w - v.z;
  gl_Position = vec4(v.x * frame.x + now.z * z, v.y * frame.y + now.w * z, (z - frame.w + 4.0) / 8.0 * z * 2.0 - z, z);
  if (T.w == 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 0.0);
}`;

export const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 at, facing, seen, body; varying float far; varying vec2 map;
uniform vec4 C, F, cut, now, frame; uniform vec3 paper, hub; uniform vec2 ring; uniform mat3 V; uniform float skin, clear, mapped, night; uniform sampler2D chart;
float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float cloud(vec3 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.28 + noise(p * 4.3 + 3.0) * 0.17; }
vec3 rough(vec3 n, vec3 p, float f, float deep) { // leans the surface by the slope of the noise under it
  float e = 0.12, c = cloud(p * f); vec3 g = vec3(cloud(p * f + vec3(e, 0, 0)), cloud(p * f + vec3(0, e, 0)), cloud(p * f + vec3(0, 0, e))) - c;
  return normalize(n - V * (g / e - dot(g / e, n) * n) * deep);
}
void main() {
  if (F.x > 0.5 && dot(body, cut.xyz) > cut.w) discard;
  if (now.y < 1.0 && cloud(at * 9.0) * 0.9 + 0.05 > now.y) discard;      // it settles out of the grains
  vec3 eye = normalize(vec3(-seen.xy, frame.w - seen.z)), n = normalize(facing), c = C.rgb;
  float inside = dot(n, eye) < 0.0 ? 1.0 : 0.0; if (inside > 0.5) n = -n;
  float gloss = 40.0, shine = 0.16, a = clear, own = 0.0, wrap = 0.18, spots = cloud(body * 7.0);
  if (skin == 1.0) { // living tissue: wet, uneven, with fine fibres
    n = rough(n, body, 13.0, 0.07);
    c *= 0.80 + 0.42 * spots; c = mix(c, c * vec3(1.12, 0.86, 0.84), smoothstep(0.55, 0.75, cloud(body * vec3(26.0, 9.0, 26.0))));
    gloss = 34.0; shine = 0.2; wrap = 0.32;
  } else if (skin == 2.0) { // painted metal
    n = rough(n, body, 60.0, 0.012); gloss = 70.0; shine = 0.5; c *= 0.94 + 0.12 * spots;
  } else if (skin == 3.0) { // rock
    n = rough(n, body, 11.0, 0.34); c *= 0.62 + 0.75 * cloud(body * 16.0); shine = 0.03;
  } else if (skin == 4.0) { // molten rock under a cooling crust
    float crust = smoothstep(0.42, 0.62, cloud(body * 13.0 + vec3(0.0, now.x * 0.12, now.x * 0.07)));
    n = rough(n, body, 13.0, 0.3); c = mix(mix(vec3(1.0, 0.74, 0.22), vec3(0.96, 0.27, 0.05), smoothstep(0.2, 0.45, spots)), vec3(0.20, 0.10, 0.08), crust * 0.8); own = 1.0 - crust * 0.85; shine = 0.08;
  } else if (skin == 5.0) { gloss = 90.0; shine = 0.75; a = min(1.0, clear + 0.55 * pow(1.0 - abs(dot(n, eye)), 2.5)); }
  else if (skin == 8.0) { // rings of ice: bands, and the dark gap between the two widest
    float r = (length(body.xz) - ring.x) / (ring.y - ring.x);
    float band = 0.55 + 0.45 * noise(vec3(r * 34.0, 1.0, 1.0)); band *= 1.0 - smoothstep(0.62, 0.64, r) * (1.0 - smoothstep(0.69, 0.71, r)) * 0.94; band *= smoothstep(0.0, 0.16, r) * 0.65 + 0.35; band *= 1.0 - smoothstep(0.985, 1.0, r);
    a = band * 0.95; if (a < 0.06) discard; c = mix(vec3(0.62, 0.54, 0.43), vec3(0.93, 0.87, 0.75), band); shine = 0.0; own = 0.12;
  } else if (skin == 9.0) { n = rough(n, body, 7.0, 0.55); c *= 0.62 + 0.62 * cloud(body * 6.0); wrap = 0.45; shine = 0.0; }
  else if (skin == 0.0) { c *= 0.95 + 0.1 * spots; shine = 0.24; }
  if (mapped > 0.5) c = texture2D(chart, map).rgb; // a real map of the surface
  if (skin == 6.0) { shine = 0.03; wrap = 0.04; }
  vec3 key = normalize(vec3(-0.45, 0.7, 0.62));
  if (night > 0.5) key = normalize(V * (hub - at));  // everything out here is lit by the Sun
  float side = dot(n, key), day = max(0.0, (side + wrap) / (1.0 + wrap));
  if (skin == 8.0) day = 0.9;
  float sky = 0.5 + 0.5 * n.y;
  vec3 lit = night > 0.5 ? vec3(0.26 + 0.40 * max(dot(n, normalize(eye + vec3(-0.5, 0.6, 0.0))), 0.0)) + vec3(0.88, 0.85, 0.78) * day : mix(vec3(0.34, 0.32, 0.33), vec3(0.50, 0.53, 0.56), sky) + vec3(0.86, 0.83, 0.77) * day;
  vec3 col = c * lit;
  col += shine * pow(max(dot(n, normalize(key + eye)), 0.0), gloss) * (inside > 0.5 ? 0.2 : 1.0);
  if (night < 0.5) col *= 1.0 - 0.32 * pow(1.0 - max(dot(n, eye), 0.0), 3.0);                 // it turns away at its edges
  if (inside > 0.5 && skin != 8.0) col *= 0.8;
  col = mix(col, c * 1.12, own);
  if (skin == 7.0) { // a star shines by itself, darker towards its edge
    float mu = max(dot(n, eye), 0.0); col = c * (0.55 + 0.75 * mu) + vec3(1.0, 0.62, 0.2) * 0.22;
  }
  if (skin == 10.0) col = c * (0.82 + 0.25 * day);
  if (F.y != 0.0) { float beat = pow(0.5 + 0.5 * cos(6.2832 * (far * F.z - now.x * F.y)), 14.0); col += beat * (c * 0.45 + 0.16); }
  float show = C.a;
  col = mix(paper * (0.78 + 0.22 * dot(lit, vec3(0.33))), col, show);
  if (skin == 5.0 || skin == 8.0 || clear < 1.0) a *= mix(0.35, 1.0, show);
  gl_FragColor = vec4(col * a, a);
}`;
