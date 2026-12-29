"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import "./NotePage.css";
import GrainView from "./GrainView";
import type { Visual as V } from "@/lib/api";
import { densities, type Figure } from "@/lib/grains";
import { chainFigure, evalFormula, flowRows, inkOf, pictureOf, pigment } from "@/lib/visualFigure";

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

/** Finds a spot for each label beside its part, where it covers the least of the other parts and no other label. */
function placeLabels(figure: Figure, sizes: [number, number][], side: number, room: [number, number]): [number, number][] {
  const maps = densities(figure), res = Math.sqrt(maps[0].length), unit = 100 / res, px = side / 100;
  const [left, top] = [(room[0] - side) / 2 / px, (room[1] - side) / 2 / px]; // space around the sheet, in sheet units
  const taken: number[][] = [];
  const over = (a: number[], b: number[]) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  return maps.map((own, p) => {
    let x0 = 100, y0 = 100, x1 = 0, y1 = 0, sx = 0, sy = 0, sum = 0;
    for (let i = 0; i < own.length; i += 3) {
      if (own[i] < 0.15) continue;
      const x = (i % res) * unit, y = Math.floor(i / res) * unit;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sx += x * own[i]; sy += y * own[i]; sum += own[i];
    }
    if (!sum) [x0, x1, y0, y1, sx, sy, sum] = [45, 55, 45, 55, 50, 50, 1];
    const w = sizes[p][0] / px / 2, h = sizes[p][1] / px / 2, cx = sx / sum, cy = sy / sum;
    const spots = [[cx, y0 - h], [cx, y1 + h], [x1 + w, cy], [x0 - w, cy], [x1 - w, y1 + h], [x0 + w, y1 + h], [x1 - w, y0 - h], [x0 + w, y0 - h], [cx, cy], [cx, y1 - h], [cx, y0 + h], [cx, cy - 2.4 * h], [cx, cy + 2.4 * h]];
    let best = spots[0], least = Infinity;
    spots.forEach(([X, Y], order) => {
      const x = Math.max(w - left, Math.min(100 + left - w, X)), y = Math.max(h - top, Math.min(100 + top - h, Y)), r = [x - w, y - h, x + w, y + h];
      let cost = order * 0.6 + Math.hypot(x - cx, y - cy) * 0.25;
      for (const t of taken) cost += over(r, t) * 4;
      for (let gx = r[0]; gx < r[2]; gx += 2.5) for (let gy = r[1]; gy < r[3]; gy += 2.5) {
        if (gx < 0 || gy < 0 || gx >= 100 || gy >= 100) continue;
        const at = Math.floor(gy / unit) * res + Math.floor(gx / unit);
        maps.forEach((m, q) => { cost += m[at] * (q === p ? 0.35 : 1.3); });
      }
      if (cost < least) { least = cost; best = [x, y]; }
    });
    taken.push([best[0] - w, best[1] - h, best[0] + w, best[1] + h]);
    return [(best[0] + left) * px, (best[1] + top) * px];
  });
}

function Drawing({ v, focus, onFocus, hide, upto }: Props<"drawing">) {
  const pic = useMemo(() => pictureOf(v), [v]), [ref, box] = useBox<HTMLDivElement>(), labels = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<[number, number][]>([]);
  // Leaves a margin for labels, so they stay beside the drawing instead of on it.
  const frame = useMemo(() => (w: number, h: number): [number, number, number] => { const s = Math.min(w * 0.94, h * 0.9); return [(w - s) / 2, (h - s) / 2, s]; }, []);
  useEffect(() => {
    if (!box) return;
    const place = () => { if (labels.current) setAt(placeLabels(pic.figure, [...labels.current.children].map((b) => [(b as HTMLElement).offsetWidth, (b as HTMLElement).offsetHeight * 0.75]), frame(...box)[2], box)); };
    place();
    void document.fonts?.ready.then(place);
  }, [pic, box, frame]);
  return (
    <div ref={ref} className="drawing relative">
      <GrainView figure={pic.figure} focus={focus} upto={upto} count={12000} box={frame} className="absolute inset-0 h-full w-full" label={hide?.size ? "A drawing to name" : `A drawing of ${pic.names.join(", ")}`} />
      <div ref={labels}>
        {v.parts.map((p, i) => (
          <button key={i} type="button" onClick={() => onFocus(focus === i ? -1 : i)} {...pressed(focus, i)}
            style={{ ...css({ "--c": `var(--t-${pic.figure.parts[i].colour})` }), position: "absolute", left: at[i]?.[0] ?? 0, top: at[i]?.[1] ?? 0, translate: "-50% -50%", visibility: at[i] && i <= upto ? "visible" : "hidden" }}>{hide?.has(i) ? <Unnamed i={i} /> : p.name.replace(/^[a-z](?=[a-z])/, (c) => c.toUpperCase())}</button>
        ))}
      </div>
    </div>
  );
}

function Flowchart({ v, focus, onFocus, hide, upto }: Props<"flowchart">) {
  const rows = useMemo(() => flowRows(v), [v]), [ref, box] = useBox<HTMLDivElement>();
  const h = box ? Math.round((box[1] / box[0]) * 20) * 5 : 0, pic = useMemo(() => (h ? pictureOf(v, h) : null), [v, h]);
  return (
    <div ref={ref} className="relative" style={{ height: `${rows.length * 7.6}em` }}>
      {pic && <GrainView figure={pic.figure} focus={focus} upto={upto} count={7000} className="absolute inset-0 h-full w-full" />}
      {pic?.labels.map(({ part, x, y }) => (
        <button key={part} type="button" onClick={() => onFocus(focus === part ? -1 : part)} {...pressed(focus, part)}
          style={{ ...tone(part), position: "absolute", visibility: part <= upto ? "visible" : "hidden", left: `${x}%`, top: `${(y / h) * 100}%`, translate: "-50% 0", width: `${100 / rows.find((r) => r.includes(part))!.length - 2}%` }}>{hide?.has(part) ? <Unnamed i={part} /> : v.nodes[part].label}</button>
      ))}
      {!hide?.size && <ul className="sr-only">{v.edges.map((e, i) => <li key={i}>{name(v, e.from)} leads to {name(v, e.to)}{e.label && ` (${e.label})`}</li>)}</ul>}
    </div>
  );
}
/** A label the class has still to find. */
const Unnamed = ({ i }: { i: number }) => <span className="unnamed"><span aria-hidden>?</span><span className="sr-only">Unnamed part {i + 1}</span></span>;

const name = (v: Extract<V, { type: "flowchart" }>, id: string) => v.nodes.find((n) => n.id === id)?.label;

/** Steps down the page: a ball for each, joined, with the words beside it. */
function Chain({ rows, focus, onFocus, upto }: { rows: { head: string; body?: string }[]; upto: number; focus: number; onFocus: (i: number) => void }) {
  const figure = useMemo(() => chainFigure(rows.length, 100), [rows.length]);
  return (
    <div className="grid grid-cols-[5em_1fr] grid-rows-[minmax(0,1fr)] gap-x-[0.8em]" style={{ height: `${rows.length * 5}em` }}>
      <div className="relative"><GrainView figure={figure} focus={focus} upto={upto} count={Math.min(6000, rows.length * 1100)} className="absolute inset-0 h-full w-full" /></div>
      <ol className="grid h-full" style={{ gridTemplateRows: `repeat(${rows.length}, minmax(0, 1fr))` }}>
        {rows.map((r, i) => (
          <li key={i} className={`flex items-center ${unbuilt(i, upto)}`}>
            <button type="button" onClick={() => onFocus(focus === i ? -1 : i)} aria-pressed={focus === i} className={`w-full text-left leading-snug transition-opacity ${focus >= 0 && focus !== i ? "opacity-40" : ""}`}>
              <span className="block font-semibold" style={{ color: inkOf(pigment(i)) }}>{r.head}</span>{r.body && <span className="block">{r.body}</span>}
            </button>
          </li>
        ))}
      </ol>
    </div>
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
const unit = (u: string) => (u && !u.startsWith(" ") && /^[a-z]{2,}/i.test(u) ? ` ${u}` : u);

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

/** A loop: the steps light up in turn until someone picks one. */
function Cycle({ v, focus, onFocus, upto }: Props<"cycle">) {
  const pic = useMemo(() => pictureOf(v), [v]), n = v.steps.length, [turn, setTurn] = useState(0), building = upto < n - 1, on = focus >= 0 && focus < n ? focus : building ? upto : turn, step = v.steps[on];
  useEffect(() => {
    if (focus >= 0 || building || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setTurn((i) => (i + 1) % n), 3200);
    return () => clearInterval(id);
  }, [n, focus, building]);
  return (
    <figure className="relative mx-auto aspect-square w-full max-w-[34em]" aria-label={`${v.title || "A cycle"}: ${v.steps.map((s) => s.label).join(", then ")}, then back to the start`}>
      <GrainView figure={pic.figure} focus={focus} upto={upto} count={8000} className="h-full w-full" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 w-[48%] -translate-x-1/2 -translate-y-1/2 text-center leading-tight">
        <p key={on} className="rise"><b className="block text-[1.15em]" style={{ color: inkOf(pigment(on)) }}>{step.label}</b>{step.detail && <span className="mt-[0.4em] block text-[0.92em]">{step.detail}</span>}</p>
      </div>
      {v.steps.map((s, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        return <button key={i} type="button" aria-label={`${i + 1}. ${s.label}`} aria-pressed={focus === i} onClick={() => onFocus(focus === i ? -1 : i)}
          className={`${i > upto ? "invisible " : ""}absolute grid h-[2.9em] w-[2.9em] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 font-bold transition-colors ${i === on ? "border-current" : "border-transparent"}`}
          style={{ left: `${50 + Math.cos(a) * 36}%`, top: `${50 + Math.sin(a) * 36}%`, color: inkOf(pigment(i)) }}><span className="grid h-[1.6em] w-[1.6em] place-items-center rounded-full bg-page">{i + 1}</span></button>;
      })}
    </figure>
  );
}

function Compare({ v, focus, onFocus, upto }: Props<"compare">) {
  const pic = useMemo(() => pictureOf(v, 46), [v]);
  return (
    <div>
      <GrainView figure={pic.figure} focus={focus} upto={upto} count={6000} className="mx-auto aspect-[100/46] w-full max-w-[34em]" />
      <div className="mt-[1em] grid grid-cols-2 gap-[1.6em]">
        {[v.left, v.right].map((s, i) => (
          <div key={i} className={`${unbuilt(i, upto)} transition-opacity ${focus >= 0 && focus !== i ? "opacity-40" : ""}`}>
            <button type="button" aria-pressed={focus === i} onClick={() => onFocus(focus === i ? -1 : i)} className="min-h-11 text-left text-[1.2em] font-semibold leading-tight" style={{ color: `var(--t-${i ? "rani" : "mor"})` }}>{s.title}</button>
            <ul className="mt-[0.4em]">{s.points.map((p, j) => <li key={j} className="border-t border-line py-[0.5em] leading-snug">{p}</li>)}</ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function KeyFacts({ v, focus, onFocus, upto }: Props<"keyfacts">) {
  const pic = useMemo(() => pictureOf(v), [v]);
  return (
    <div className="facts grid items-center gap-[1.6em]">
      <GrainView figure={pic.figure} focus={focus} upto={upto} count={6500} className="mx-auto aspect-square w-full max-w-[20em]" />
      <ul>
        {v.facts.map((f, i) => (
          <li key={i} className={`border-t border-line first:border-0 ${unbuilt(i, upto)}`}>
            <button type="button" aria-pressed={focus === i} onClick={() => onFocus(focus === i ? -1 : i)} className={`flex w-full items-baseline gap-[0.7em] py-[0.65em] text-left leading-snug transition-opacity ${focus >= 0 && focus !== i ? "opacity-40" : ""}`}>
              <span className="h-[0.7em] w-[0.7em] shrink-0 rounded-full" style={{ background: `var(--g-${pigment(i)})` }} aria-hidden />{f.text}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The picture for one idea. Without `focus` it looks after its own chosen part. `hide` turns the names of those parts into question marks. `upto`: the last part built so far. */
export default function Visual({ v, focus, onFocus, hide, upto = Infinity }: { v: V; upto?: number; focus?: number; onFocus?: (part: number) => void; hide?: Set<number> }) {
  const [own, setOwn] = useState(-1), part = { focus: focus ?? own, onFocus: onFocus ?? setOwn, hide, upto };
  if (v.type === "drawing") return <Drawing v={v} {...part} />;
  if (v.type === "flowchart") {
    const rows = flowRows(v);
    // One thing after another reads better as steps with the words beside them.
    return rows.length > 2 && rows.every((r, i) => r.length === 1 && r[0] === i) ? <Chain rows={v.nodes.map((n) => ({ head: n.label }))} {...part} /> : <Flowchart v={v} {...part} />;
  }
  if (v.type === "cycle") return <Cycle v={v} {...part} />;
  if (v.type === "compare") return <Compare v={v} {...part} />;
  if (v.type === "timeline") return <Chain rows={v.events.map((e) => ({ head: e.when, body: e.label }))} {...part} />;
  if (v.type === "chart") return v.chart_type === "line" ? <Line v={v} /> : <Bars v={v} upto={upto} />;
  if (v.type === "slider") return <Slider v={v} />;
  if (v.type === "keyfacts") return <KeyFacts v={v} {...part} />;
  return null; // a newer kind of picture than this page knows
}
