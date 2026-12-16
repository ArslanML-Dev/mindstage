"use client";
import { useEffect, useMemo, useState } from "react";
import type { Visual as V } from "@/lib/api";

const SAFE = /^(\s*(Math\.(sin|cos|tan|sqrt|pow|PI|abs|log|exp)|x|\d+(\.\d+)?|[+\-*/(),]))+\s*$/;

function evalFormula(formula: string, x: number): number | null {
  if (!SAFE.test(formula)) return null; // the server already validated this; checked again here
  try {
    const v = new Function("x", `return (${formula});`)(x) as number;
    return Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

function Flowchart({ v }: { v: Extract<V, { type: "flowchart" }> }) {
  const layout = useMemo(() => {
    const level: Record<string, number> = {};
    const incoming = new Set(v.edges.map((e) => e.to));
    const queue = v.nodes.filter((n) => !incoming.has(n.id)).map((n) => n.id);
    if (!queue.length && v.nodes[0]) queue.push(v.nodes[0].id);
    queue.forEach((id) => (level[id] = 0));
    for (let i = 0; i < queue.length; i++) {
      for (const e of v.edges.filter((e) => e.from === queue[i])) {
        if (level[e.to] === undefined) { level[e.to] = level[queue[i]] + 1; queue.push(e.to); }
      }
    }
    v.nodes.forEach((n) => (level[n.id] ??= 0));
    const cols: Record<number, string[]> = {};
    v.nodes.forEach((n) => (cols[level[n.id]] ||= []).push(n.id));
    const ncols = Math.max(...Object.keys(cols).map(Number)) + 1;
    const W = 760, colW = W / ncols, boxW = Math.min(170, colW - 30), boxH = 46;
    const maxRows = Math.max(...Object.values(cols).map((c) => c.length));
    const H = Math.max(160, maxRows * 78 + 20);
    const pos: Record<string, { x: number; y: number }> = {};
    Object.entries(cols).forEach(([c, ids]) =>
      ids.forEach((id, r) => {
        pos[id] = { x: Number(c) * colW + (colW - boxW) / 2, y: (H / (ids.length + 1)) * (r + 1) - boxH / 2 };
      }));
    return { pos, W, H, boxW, boxH };
  }, [v]);
  const { pos, W, H, boxW, boxH } = layout;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" fill="#f2b544" />
        </marker>
      </defs>
      {v.edges.map((e, i) => {
        const a = pos[e.from], b = pos[e.to];
        if (!a || !b) return null;
        const x1 = a.x + boxW, y1 = a.y + boxH / 2, x2 = b.x, y2 = b.y + boxH / 2;
        const back = x2 <= x1;
        const d = back
          ? `M${a.x + boxW / 2},${a.y + boxH} C${a.x + boxW / 2},${a.y + boxH + 40} ${b.x + boxW / 2},${b.y + boxH + 40} ${b.x + boxW / 2},${b.y + boxH}`
          : `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2 - 2},${y2}`;
        return (
          <g key={i}>
            <path d={d} fill="none" stroke="#f2b544" strokeWidth="1.6" markerEnd="url(#arrow)" opacity="0.85"
              className="draw" style={{ "--i": i } as React.CSSProperties} />
            {e.label && (
              <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 6} fill="#c9b8a8" fontSize="12" textAnchor="middle">{e.label}</text>
            )}
          </g>
        );
      })}
      {v.nodes.map((n, i) => (
        <g key={n.id} className="fade-up" style={{ "--i": i } as React.CSSProperties}>
          <rect x={pos[n.id].x} y={pos[n.id].y} width={boxW} height={boxH} rx="10" fill="#1d1114" stroke="#4a2a30" />
          <text x={pos[n.id].x + boxW / 2} y={pos[n.id].y + boxH / 2 + 5} fill="#f6eddc" fontSize="14" textAnchor="middle">
            {n.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

function Chart({ v }: { v: Extract<V, { type: "chart" }> }) {
  const W = 760, H = 280, pad = 40, max = Math.max(...v.values, 0) || 1;
  const step = (W - pad * 2) / v.values.length;
  const y = (val: number) => H - pad - (val / max) * (H - pad * 2);
  return (
    <figure>
      {v.title && <figcaption className="mb-2 text-sm text-mist">{v.title}</figcaption>}
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="#4a2a30" />
        {v.chart_type === "line" ? (
          <polyline fill="none" stroke="#f2b544" strokeWidth="3" className="draw" strokeLinejoin="round"
            points={v.values.map((val, i) => `${pad + step * i + step / 2},${y(val)}`).join(" ")} />
        ) : (
          v.values.map((val, i) => (
            <rect key={i} x={pad + step * i + step * 0.2} y={y(val)} width={step * 0.6} height={H - pad - y(val)}
              rx="6" fill="#f2b544" opacity="0.9" className="grow-y" style={{ "--i": i } as React.CSSProperties}>
              <title>{`${v.labels[i]}: ${val}${v.unit}`}</title>
            </rect>
          ))
        )}
        {v.values.map((val, i) => (
          <g key={i} className="fade-up" style={{ "--i": i + 3 } as React.CSSProperties}>
            <text x={pad + step * i + step / 2} y={y(val) - 8} fill="#f6eddc" fontSize="13" textAnchor="middle">
              {val}{v.unit}
            </text>
            <text x={pad + step * i + step / 2} y={H - pad + 20} fill="#c9b8a8" fontSize="12" textAnchor="middle">
              {v.labels[i]}
            </text>
          </g>
        ))}
      </svg>
    </figure>
  );
}

function Slider({ v }: { v: Extract<V, { type: "slider" }> }) {
  const [x, setX] = useState(v.value);
  const result = evalFormula(v.formula, x);
  const share = result === null ? 0 : Math.max(0, Math.min(1, result / (Math.abs(evalFormula(v.formula, v.max) ?? 1) || 1)));
  return (
    <div className="space-y-5">
      <label className="block text-sm text-mist">
        {v.label}: <span className="font-semibold text-paper tabular-nums">{Number(x.toFixed(2))}{v.unit}</span>
        <span className="ml-2 text-xs text-spot">← drag me</span>
        <input type="range" min={v.min} max={v.max} step={(v.max - v.min) / 100} value={x}
          onChange={(e) => setX(Number(e.target.value))} className="mt-2 w-full accent-[#f2b544]" />
      </label>
      <div>
        <div className="mb-1 text-sm text-mist">{v.result_label}</div>
        <div className="h-6 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-gradient-to-r from-spot/70 to-spot transition-[width] duration-200" style={{ width: `${share * 100}%` }} />
        </div>
        <div className="mt-2 font-display text-3xl tabular-nums">
          {result === null ? "—" : result.toFixed(1)}{v.result_unit}
        </div>
      </div>
    </div>
  );
}

/** A loop drawn as a ring: a spotlight travels round it, and the lit step's detail shows in the middle. */
function Cycle({ v }: { v: Extract<V, { type: "cycle" }> }) {
  const n = v.steps.length, R = 150, C = 210;
  const [lit, setLit] = useState(0);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setLit((i) => (i + 1) % n), 2600);
    return () => clearInterval(id);
  }, [n, held]);
  const at = (i: number) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { x: C + R * Math.cos(a), y: C + R * Math.sin(a), a };
  };
  const step = v.steps[lit];
  return (
    <figure className="grid items-center gap-6 md:grid-cols-[minmax(0,420px)_1fr]">
      <svg viewBox="0 0 420 420" className="mx-auto w-full max-w-[420px]" role="img"
        aria-label={`${v.title || "Cycle"}: ${v.steps.map((s) => s.label).join(", then ")}, then back to the start`}>
        <defs>
          <radialGradient id="cy-glow"><stop offset="0" stopColor="#f2b544" stopOpacity="0.9" /><stop offset="1" stopColor="#f2b544" stopOpacity="0" /></radialGradient>
        </defs>
        <circle cx={C} cy={C} r={R} fill="none" stroke="#3b2328" strokeWidth="2" />
        <circle cx={C} cy={C} r={R} fill="none" stroke="#f2b544" strokeWidth="2.5" strokeDasharray="6 10"
          className="cycle-spin" opacity="0.7" />
        {v.steps.map((s, i) => {
          const p = at(i), on = i === lit;
          return (
            <g key={i} onMouseEnter={() => { setHeld(true); setLit(i); }} onMouseLeave={() => setHeld(false)}
              onClick={() => { setHeld(true); setLit(i); }} className="cursor-pointer">
              {on && <circle cx={p.x} cy={p.y} r="46" fill="url(#cy-glow)" />}
              <circle cx={p.x} cy={p.y} r="26" fill={on ? "#f2b544" : "#1d1114"} stroke="#f2b544" strokeWidth="2"
                style={{ transition: "fill 400ms" }} />
              <text x={p.x} y={p.y + 6} textAnchor="middle" fontSize="17" fontWeight="700"
                fill={on ? "#110a0b" : "#f2b544"}>{i + 1}</text>
            </g>
          );
        })}
        <text x={C} y={C - 8} textAnchor="middle" fontSize="20" fill="#f6eddc" fontFamily="var(--font-fraunces)">
          {step.label.length > 22 ? step.label.slice(0, 21) + "…" : step.label}
        </text>
        <text x={C} y={C + 18} textAnchor="middle" fontSize="12" fill="#c9b8a8" letterSpacing="2">
          {`STEP ${lit + 1} OF ${n}`}
        </text>
      </svg>
      <ol className="space-y-2">
        {v.title && <li className="eyebrow text-spot">{v.title}</li>}
        {v.steps.map((s, i) => (
          <li key={i}>
            <button type="button" onClick={() => { setHeld(true); setLit(i); }}
              className={`w-full rounded-xl border px-4 py-3 text-left transition-all duration-300 ${i === lit ? "border-spot bg-spot/10 translate-x-1" : "border-line bg-panel/60 opacity-70 hover:opacity-100"}`}>
              <span className="font-mono text-xs text-spot">{String(i + 1).padStart(2, "0")}</span>{" "}
              <span className="font-semibold">{s.label}</span>
              {s.detail && <span className="block text-sm text-mist">{s.detail}</span>}
            </button>
          </li>
        ))}
      </ol>
    </figure>
  );
}

function Compare({ v }: { v: Extract<V, { type: "compare" }> }) {
  const side = (s: typeof v.left, from: "left" | "right") => (
    <div className={`rounded-2xl border border-line bg-panel/70 p-5 ${from === "left" ? "slide-l" : "slide-r"}`}>
      <h4 className="font-display text-2xl text-spot">{s.title}</h4>
      <ul className="mt-3 space-y-2">
        {s.points.map((p, i) => (
          <li key={i} className="fade-up flex gap-2" style={{ "--i": i + 2 } as React.CSSProperties}>
            <span className="text-spot" aria-hidden>✦</span>{p}
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <div className="relative grid gap-4 md:grid-cols-2">
      {side(v.left, "left")}
      {side(v.right, "right")}
      <span className="pop absolute left-1/2 top-1/2 hidden h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-spot bg-ink font-display text-lg italic text-spot md:grid"
        aria-hidden>vs</span>
    </div>
  );
}

function Timeline({ v }: { v: Extract<V, { type: "timeline" }> }) {
  return (
    <ol className="relative grid gap-6 border-l-2 border-line pl-6 md:grid-flow-col md:auto-cols-fr md:border-l-0 md:border-t-2 md:pl-0 md:pt-6">
      <span className="timeline-fill absolute -left-[2px] top-0 w-[2px] bg-spot md:left-0 md:-top-[2px] md:h-[2px]" aria-hidden />
      {v.events.map((e, i) => (
        <li key={i} className="fade-up relative" style={{ "--i": i * 2 } as React.CSSProperties}>
          <span className="absolute -left-[33px] top-1 h-4 w-4 rounded-full border-2 border-spot bg-ink md:-top-[33px] md:left-0" aria-hidden />
          <p className="font-mono text-sm text-spot">{e.when}</p>
          <p className="mt-1">{e.label}</p>
        </li>
      ))}
    </ol>
  );
}

export default function Visual({ v }: { v: V }) {
  if (v.type === "flowchart") return <Flowchart v={v} />;
  if (v.type === "cycle") return <Cycle v={v} />;
  if (v.type === "compare") return <Compare v={v} />;
  if (v.type === "timeline") return <Timeline v={v} />;
  if (v.type === "chart") return <Chart v={v} />;
  if (v.type === "slider") return <Slider v={v} />;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {v.facts.map((f, i) => (
        <li key={i} className="fade-up card-hover flex items-center gap-3 rounded-xl border border-line bg-panel p-4"
          style={{ "--i": i } as React.CSSProperties}>
          <span className="text-2xl" aria-hidden>{f.emoji}</span>
          <span>{f.text}</span>
        </li>
      ))}
    </ul>
  );
}
