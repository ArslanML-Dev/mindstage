"use client";
import { useEffect, useLayoutEffect, useId, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import "./NotePage.css";
import GrainView from "./GrainView";
import type { Visual as V } from "@/lib/api";
import { densities, type Figure } from "@/lib/grains";
import { evalFormula, flowRows, inkOf, pictureOf, pigment } from "@/lib/visualFigure";

const ModelPicture = dynamic(() => import("./ModelPicture"), { ssr: false, loading: () => <div className="shimmer model-pic" /> }); // the 3D viewer loads with the first lesson that needs it

/** focus: the part brought forward (-1 for none). onFocus: the class touched a part. `v` must keep its identity between renders. */
type Props<T extends V["type"]> = { v: Extract<V, { type: T }>; focus: number; onFocus: (part: number) => void; hide?: Set<number>; upto: number };
const css = (vars: Record<string, string | number>) => vars as React.CSSProperties;
/** The drawn sheet and its box must agree, so heights are set in em: text and picture grow together on a board. */
const tone = (i: number) => css({ "--c": inkOf(pigment(i)) });
const pressed = (focus: number, i: number) => ({ "aria-pressed": focus === i, className: `part ${focus >= 0 && focus !== i ? "opacity-40" : ""}` });

/** A part that has not been built yet keeps its place, but is not there. */
const unbuilt = (i: number, upto: number) => (i > upto ? "invisible" : upto < Infinity ? "arrive" : "");

/** Width and height of an element in px, kept up to date. */
function useBox<T extends HTMLElement>() {
  const ref = useRef<T>(null), [box, setBox] = useState<[number, number] | null>(null);
  useLayoutEffect(() => {
    const el = ref.current!, read = () => setBox((b) => (b && b[0] === el.clientWidth && b[1] === el.clientHeight ? b : [el.clientWidth, el.clientHeight]));
    read();
    const o = new ResizeObserver(read);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, box] as const;
}

type Label = { left: boolean; y: number; to: [number, number] };
/** Names stand in two columns, as in a textbook, each with a line to a spot well inside its part. */
function placeLabels(figure: Figure, tall: number[], [fx, fy, side]: [number, number, number], high: number): Label[] {
  const maps = densities(figure), res = Math.sqrt(maps[0].length), k = side / res;
  const middle = maps.map((m) => { let x = 0, sum = 0; for (let i = 0; i < m.length; i += 3) { x += (i % res) * m[i]; sum += m[i]; } return sum ? x / sum : res / 2; });
  const order = maps.map((_, i) => i).sort((p, q) => middle[p] - middle[q]), lefts = new Set(order.slice(0, Math.ceil(order.length / 2)));
  const out = maps.map((m, p): Label => {
    const left = lefts.has(p);
    let best = -1, to: [number, number] = [res / 2, res / 2];
    for (let y = 4; y < res - 4; y += 2) for (let x = 4; x < res - 4; x += 2) {
      const i = y * res + x;
      if (m[i] < 0.15) continue;
      const inside = Math.min(m[i], m[i - 3], m[i + 3], m[i - 3 * res], m[i + 3 * res]), score = Math.min(0.5, inside) * 2 + m[i] * 0.3 + (left ? res - x : x) / res * 0.5;
      if (score > best) { best = score; to = [x, y]; }
    }
    return { left, y: 0, to: [fx + to[0] * k, fy + to[1] * k] };
  });
  for (const left of [true, false]) {
    const column = out.map((_, i) => i).filter((i) => out[i].left === left).sort((p, q) => out[p].to[1] - out[q].to[1]);
    column.forEach((i, n) => { const above = column[n - 1]; out[i].y = Math.max(out[i].to[1] - tall[i] / 2, n ? out[above].y + tall[above] + 6 : 0); });
    for (let n = column.length - 1, floor = high; n >= 0; n--) { const i = column[n]; out[i].y = Math.max(0, Math.min(out[i].y, floor - tall[i])); floor = out[i].y - 6; }
  }
  return out;
}

function Drawing({ v, focus, onFocus, hide, upto }: Props<"drawing">) {
  const pic = useMemo(() => pictureOf(v), [v]), [ref, box] = useBox<HTMLDivElement>(), labels = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<(Label & { w: number; h: number })[]>([]);
  // Leaves the sides free for the names.
  const frame = useMemo(() => (w: number, h: number): [number, number, number] => { const s = Math.min(w * 0.7, h * 0.96); return [(w - s) / 2, (h - s) / 2, s]; }, []);
  useEffect(() => {
    if (!box) return;
    const place = () => { if (!labels.current) return; const all = [...labels.current.children] as HTMLElement[]; setAt(placeLabels(pic.figure, all.map((b) => b.offsetHeight), frame(...box), box[1]).map((l, i) => ({ ...l, w: all[i].offsetWidth, h: all[i].offsetHeight }))); };
    place();
    void document.fonts?.ready.then(place);
  }, [pic, box, frame]);
  const seen = (i: number) => (i <= upto ? (focus >= 0 && focus !== i ? 0.3 : 1) : 0);
  return (
    <div ref={ref} className="drawing relative">
      <GrainView figure={pic.figure} focus={focus} upto={upto} count={12000} box={frame} className="absolute inset-0 h-full w-full" label={hide?.size ? "A drawing to name" : `A drawing of ${pic.names.join(", ")}`} />
      {box && <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>{at.map((l, i) => <g key={i} opacity={seen(i)} stroke="var(--ink)" fill="var(--ink)"><path d={`M${l.left ? l.w + 3 : box[0] - l.w - 3} ${l.y + l.h / 2}L${l.to[0]} ${l.to[1]}`} strokeWidth="1.2" /><circle cx={l.to[0]} cy={l.to[1]} r="3" /></g>)}</svg>}
      <div ref={labels}>
        {v.parts.map((p, i) => (
          <button key={i} type="button" onClick={() => onFocus(focus === i ? -1 : i)} {...pressed(focus, i)}
            style={{ ...css({ "--c": `var(--t-${pic.figure.parts[i].colour})` }), position: "absolute", [at[i]?.left === false ? "right" : "left"]: 0, top: at[i]?.y ?? 0, textAlign: at[i]?.left === false ? "right" : "left", visibility: at[i] && i <= upto ? "visible" : "hidden" }}>{hide?.has(i) ? <Unnamed i={i} /> : p.name.replace(/^[a-z](?=[a-z])/, (c) => c.toUpperCase())}</button>
        ))}
      </div>
    </div>
  );
}

/** Boxes and arrows. Each box can be touched for what the lesson says about it. */
function Flowchart({ v, focus, onFocus, hide, upto }: Props<"flowchart">) {
  const rows = useMemo(() => flowRows(v), [v]), [ref, box] = useBox<HTMLDivElement>(), marker = useId();
  const spot = useMemo(() => {
    const at: { x: number; y: number; w: number }[] = [];
    rows.forEach((row, y) => row.forEach((i, x) => { at[i] = { x: (x + 0.5) / row.length, y: (y + 0.5) / rows.length, w: Math.min(0.46, 0.92 / row.length) }; }));
    return at;
  }, [rows]);
  const em = box ? box[1] / (rows.length * 7) : 0, index = useMemo(() => new Map(v.nodes.map((n, i) => [n.id, i])), [v]);
  const lines = !box ? [] : v.edges.flatMap((e) => {
    const f = index.get(e.from), t = index.get(e.to);
    if (f === undefined || t === undefined || f === t || Math.max(f, t) > upto) return [];
    const a = spot[f], b = spot[t], [W, H] = box, half = em * 1.95, gap = 4;
    let x1 = a.x * W, y1 = a.y * H + half, x2 = b.x * W, y2 = b.y * H - half - gap, d: string;
    if (Math.abs(a.y - b.y) < 0.01) { const s = Math.sign(b.x - a.x); y1 = y2 = a.y * H; x1 += (s * a.w * W) / 2; x2 -= s * ((b.w * W) / 2 + gap); d = `M${x1} ${y1}L${x2} ${y2}`; }
    else if (b.y > a.y) { const m = (y1 + y2) / 2; d = `M${x1} ${y1}C${x1} ${m} ${x2} ${m} ${x2} ${y2}`; }
    else { x1 += (a.w * W) / 2; y1 = a.y * H; x2 += (b.w * W) / 2 + gap; y2 = b.y * H; const out = Math.min(W - 3, Math.max(x1, x2) + em * 2.4); d = `M${x1} ${y1}C${out} ${y1} ${out} ${y2} ${x2} ${y2}`; }
    return [{ d, label: e.label, x: (x1 + x2) / 2, y: (y1 + y2) / 2, on: focus < 0 || focus === f || focus === t }];
  });
  return (
    <div ref={ref} className="flow relative" style={{ height: `${rows.length * 7}em` }}>
      <svg className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        <defs><marker id={marker} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M0 0L10 5 0 10z" fill="var(--soft)" /></marker></defs>
        {lines.map((l) => <path key={l.d} d={l.d} fill="none" stroke="var(--soft)" strokeWidth="2" markerEnd={`url(#${marker})`} opacity={l.on ? 1 : 0.25} />)}
      </svg>
      {lines.map((l) => l.label && <span key={l.d} aria-hidden className="absolute max-w-[11em] -translate-x-1/2 -translate-y-1/2 bg-page px-[0.4em] text-center text-[0.82em] leading-tight text-soft" style={{ left: l.x, top: l.y }}>{l.label}</span>)}
      {spot.map((p, i) => (
        <button key={i} type="button" onClick={() => onFocus(focus === i ? -1 : i)} aria-pressed={focus === i} className={`flow-box ${unbuilt(i, upto)} ${focus >= 0 && focus !== i ? "opacity-50" : ""}`}
          style={{ ...tone(i), left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: `${p.w * 100}%` }}>{hide?.has(i) ? <Unnamed i={i} /> : v.nodes[i].label}</button>
      ))}
      {!hide?.size && <ul className="sr-only">{v.edges.map((e, i) => <li key={i}>{name(v, e.from)} leads to {name(v, e.to)}{e.label && ` (${e.label})`}</li>)}</ul>}
    </div>
  );
}
/** A label the class has still to find. */
const Unnamed = ({ i }: { i: number }) => <span className="unnamed"><span aria-hidden>?</span><span className="sr-only">Unnamed part {i + 1}</span></span>;

const name = (v: Extract<V, { type: "flowchart" }>, id: string) => v.nodes.find((n) => n.id === id)?.label;

/** Steps down the page, each with its number and what happens in it. */
function Chain({ rows, focus, onFocus, upto, dates = false }: { rows: { head: string; body?: string }[]; upto: number; focus: number; onFocus: (i: number) => void; dates?: boolean }) {
  return (
    <ol className={`chain ${dates ? "chain-dates" : ""}`}>
      {rows.map((r, i) => (
        <li key={i} className={unbuilt(i, upto)} style={tone(i)}>
          <button type="button" onClick={() => onFocus(focus === i ? -1 : i)} aria-pressed={focus === i} className={focus >= 0 && focus !== i ? "opacity-45" : ""}>
            <i aria-hidden>{dates ? "" : i + 1}</i><span><b>{r.head}</b>{r.body && <span className="block">{r.body}</span>}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function Bars({ v, upto }: { v: Extract<V, { type: "chart" }>; upto: number }) {
  const pic = useMemo(() => pictureOf(v), [v]);
  const max = Math.max(...v.values, 0) || 1;
  return (
    <figure>
      {v.title && <figcaption className="mb-[0.8em] text-soft">{v.title}</figcaption>}
      <ul className="space-y-[0.9em]">
        {v.values.map((val, i) => <Bar key={i} built={i <= upto} label={v.labels[i]} value={`${val.toLocaleString()}${unit(v.unit)}`} share={Math.max(0, val) / max} colour={pic.figure.parts[i].colour} />)}
      </ul>
    </figure>
  );
}
const unit = (u: string) => (u && /^[\p{L}µ]/u.test(u) && !/^x$/i.test(u) ? ` ${u}` : u);

/** One bar of grains, filled to its share. */
function Bar({ label, value, share, colour, built }: { built: boolean; label: string; value: string; share: number; colour: Figure["parts"][number]["colour"] }) {
  const [ref, box] = useBox<HTMLDivElement>(), h = box ? Math.max(2, Math.round((box[1] / box[0]) * 200) / 2) : 0;
  const figure = useMemo((): Figure => ({ id: `bar/${colour}/${share}/${h}`, h: h || 4, parts: [{ name: label, colour, draw: (c) => { c.fillStyle = "#000"; c.fillRect(0, h * 0.06, Math.max(0.6, share * 100), h * 0.88); } }] }), [colour, share, h, label]);
  return (
    <li className={built ? "" : "invisible"}>
      <p className="flex justify-between gap-3"><span>{label}</span><b className="tabular-nums" style={{ color: inkOf(colour) }}>{value}</b></p>
      <div ref={ref} className="mt-[0.3em] h-[2.4em]">{h > 0 && built && <GrainView figure={figure} start={0.2} count={Math.round(400 + 1500 * share)} className="h-full w-full" />}</div>
    </li>
  );
}

function Line({ v }: { v: Extract<V, { type: "chart" }> }) {
  const h = 60, pic = useMemo(() => pictureOf(v, h), [v]), many = v.labels.length > 5;
  return (
    <figure>
      {v.title && <figcaption className="mb-[2em] text-soft">{v.title}</figcaption>}
      <div className="mx-[1.4em]">
        <div className="relative aspect-[5/3]">
          <GrainView figure={pic.figure} count={7000} className="absolute inset-0 h-full w-full" />
          {pic.labels.map(({ x, y }, i) => (
            <span key={i} className={`absolute -translate-x-1/2 font-semibold tabular-nums ${many && i % 2 ? "max-sm:hidden" : ""}`} style={{ left: `${x}%`, top: `calc(${(y / h) * 100}% - 2em)` }}>{v.values[i].toLocaleString()}{i === v.values.length - 1 ? unit(v.unit) : ""}</span>
          ))}
        </div>
        <div className="relative mt-[0.4em] h-[2.8em] text-[0.88em] text-soft">
          {v.labels.map((l, i) => <span key={i} className={`absolute -translate-x-1/2 text-center leading-tight ${many && i % 2 ? "max-sm:hidden" : ""}`} style={{ left: `${pic.labels[i].x}%`, maxWidth: "6em" }}>{l}</span>)}
        </div>
      </div>
    </figure>
  );
}

function Slider({ v }: { v: Extract<V, { type: "slider" }> }) {
  const h = 58, pic = useMemo(() => pictureOf(v, h), [v]), [x, setX] = useState(v.value), result = evalFormula(v.formula, x), at = ((x - v.min) / (v.max - v.min)) * 100;
  return (
    <div>
      <p className="text-soft">{v.result_label}</p>
      <output className="block text-[2.2em] font-semibold leading-tight tracking-tight tabular-nums" style={{ color: "var(--t-mor)" }}>{result === null ? "–" : Number(result.toFixed(1)).toLocaleString()}{unit(v.result_unit)}</output>
      <GrainView figure={pic.figure} limit={at} count={8000} className="mt-[0.6em] aspect-[100/58] w-full" />
      <label className="mt-[0.2em] block">
        <input type="range" min={v.min} max={v.max} step={(v.max - v.min) / 100} value={x} onChange={(e) => setX(Number(e.target.value))} style={css({ "--at": `${at}%` })} />
        <span className="flex justify-between gap-3"><span className="font-medium">{v.label}</span><b className="tabular-nums">{Number(x.toFixed(2)).toLocaleString()}{unit(v.unit)}</b></span>
      </label>
    </div>
  );
}

/** A loop: boxes on a ring, with what happens at each step in the middle. The steps light up in turn until someone picks one. */
function Cycle({ v, focus, onFocus, upto }: Props<"cycle">) {
  const n = v.steps.length, [turn, setTurn] = useState(0), building = upto < n - 1, on = focus >= 0 && focus < n ? focus : building ? upto : turn, step = v.steps[on];
  useEffect(() => {
    if (focus >= 0 || building || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setTurn((i) => (i + 1) % n), 3200);
    return () => clearInterval(id);
  }, [n, focus, building]);
  const at = (t: number) => { const a = (t / n) * Math.PI * 2 - Math.PI / 2; return [50 + Math.cos(a) * 34, 42 + Math.sin(a) * 34, (Math.atan2(Math.cos(a) * 34, -Math.sin(a) * 34) * 180) / Math.PI] as const; };
  return (
    <figure className="flow loop" aria-label={`${v.title || "A cycle"}: ${v.steps.map((s) => s.label).join(", then ")}, then back to the start`}>
      <svg viewBox="0 0 100 84" className="absolute inset-0 h-full w-full" aria-hidden>
        {v.steps.map((_, i) => {
          if (i + 1 > upto && building) return null;
          const [x, y, r] = at(i + 0.5), [x0, y0] = at(i), [x1, y1] = at(i + 1);
          return <g key={i} stroke="var(--soft)" fill="none" strokeWidth=".55"><path d={`M${x0} ${y0}A34 34 0 0 1 ${x1} ${y1}`} /><path d="M-1.7 -1.5L1.3 0L-1.7 1.5z" fill="var(--soft)" transform={`translate(${x} ${y}) rotate(${r})`} /></g>;
        })}
      </svg>
      <div className="pointer-events-none absolute left-1/2 top-1/2 w-[38%] -translate-x-1/2 -translate-y-1/2 text-center leading-snug"><p key={on} className="rise">{step.detail || step.label}</p></div>
      {v.steps.map((s, i) => {
        const [x, y] = at(i);
        return <button key={i} type="button" aria-pressed={focus === i} onClick={() => onFocus(focus === i ? -1 : i)} className={`flow-box ${unbuilt(i, upto)} ${i === on ? "is-on" : ""}`} style={{ ...tone(i), left: `${x}%`, top: `${(y / 84) * 100}%`, width: n > 5 ? "25%" : "30%" }}>{s.label}</button>;
      })}
    </figure>
  );
}

/** Two things side by side, point against point. */
function Compare({ v, focus, onFocus, upto }: Props<"compare">) {
  return (
    <div className="versus">
      {[v.left, v.right].map((s, i) => (
        <div key={i} className={`${unbuilt(i, upto)} transition-opacity ${focus >= 0 && focus !== i ? "opacity-45" : ""}`} style={css({ "--c": `var(--t-${i ? "rani" : "mor"})` })}>
          <button type="button" aria-pressed={focus === i} onClick={() => onFocus(focus === i ? -1 : i)}>{s.title}</button>
          <ul>{s.points.map((p, j) => <li key={j}>{p}</li>)}</ul>
        </div>
      ))}
    </div>
  );
}

function KeyFacts({ v, focus, onFocus, upto }: Props<"keyfacts">) {
  return <Chain rows={v.facts.map((f) => { const m = /^([^:]{2,40}):\s+(.+)$/.exec(f.text); return m ? { head: m[1], body: m[2] } : { head: "", body: f.text }; })} focus={focus} onFocus={onFocus} upto={upto} />;
}

/** What the lesson says about one part, for the parts that have something to say. */
export const noteOf = (v: V, part: number): { name: string; note: string } | null => {
  const p = part < 0 ? undefined : v.type === "drawing" || v.type === "model" ? v.parts[part] : undefined, n = part >= 0 && v.type === "flowchart" && flowRows(v).some((r) => r.length > 1) ? v.nodes[part] : undefined;
  return p?.note ? { name: p.name, note: p.note } : n?.detail ? { name: n.label, note: n.detail } : null;
};

/** The picture for one idea. Without `focus` it looks after its own chosen part. `hide` turns the names of those parts into question marks. `upto`: the last part built so far. */
export default function Visual({ v, focus, onFocus, hide, upto = Infinity, still }: { v: V; still?: boolean; upto?: number; focus?: number; onFocus?: (part: number) => void; hide?: Set<number> }) {
  const [own, setOwn] = useState(-1), part = { focus: focus ?? own, onFocus: onFocus ?? setOwn, hide, upto };
  if (v.type === "model") return <ModelPicture v={v} {...part} hide={!!hide} still={still} />;
  if (v.type === "drawing") return <Drawing v={v} {...part} />;
  if (v.type === "flowchart") {
    const rows = flowRows(v);
    // One thing after another reads better as steps with the words beside them.
    return rows.length > 2 && rows.every((r, i) => r.length === 1 && r[0] === i) ? <Chain rows={v.nodes.map((n, i) => ({ head: hide?.has(i) ? "?" : n.label, body: n.detail }))} {...part} /> : <Flowchart v={v} {...part} />;
  }
  if (v.type === "cycle") return <Cycle v={v} {...part} />;
  if (v.type === "compare") return <Compare v={v} {...part} />;
  if (v.type === "timeline") return <Chain rows={v.events.map((e) => ({ head: e.when, body: e.label }))} dates {...part} />;
  if (v.type === "chart") return v.chart_type === "line" ? <Line v={v} /> : <Bars v={v} upto={upto} />;
  if (v.type === "slider") return <Slider v={v} />;
  if (v.type === "keyfacts") return <KeyFacts v={v} {...part} />;
  return null; // a newer kind of picture than this page knows
}
