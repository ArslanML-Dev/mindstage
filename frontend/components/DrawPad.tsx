"use client";
import { useState } from "react";
import { Spinner } from "./GenerateProgress";
import Icon from "./Icon";
import InkTools, { FIRST_INK } from "./InkTools";
import Sheet from "./Sheet";
import { api, type Visual } from "@/lib/api";
import { toJpeg, type Stroke } from "@/lib/ink";

/** A sheet to draw on, with its own undo. The strokes belong to whoever shows it. */
export function DrawPad({ strokes, onStrokes, label, visual }: { strokes: Stroke[]; onStrokes: (s: Stroke[]) => void; label: string; visual?: Visual | null }) {
  const [ink, setInk] = useState({ ...FIRST_INK, colour: "ink" as typeof FIRST_INK.colour });
  const [past, setPast] = useState<Stroke[][]>([]), [future, setFuture] = useState<Stroke[][]>([]);
  const set = (next: Stroke[]) => { setPast((p) => [...p.slice(-60), strokes]); setFuture([]); onStrokes(next); };
  return (
    <div>
      <Sheet strokes={strokes} visual={visual} ink={ink} label={label} onAdd={(s) => set([...strokes, s].slice(-400))} onErase={(gone) => set(strokes.filter((s) => !gone.includes(s)))} />
      <div className="mt-2">
        <InkTools ink={ink} onInk={setInk} clear={strokes.length ? () => set([]) : undefined}
          undo={past.length ? () => { setFuture((f) => [...f, strokes]); onStrokes(past[past.length - 1]); setPast(past.slice(0, -1)); } : undefined}
          redo={future.length ? () => { setPast((p) => [...p, strokes]); onStrokes(future[future.length - 1]); setFuture(future.slice(0, -1)); } : undefined} />
      </div>
    </div>
  );
}

type Check = { got: string[]; missing: string[]; next: string; engine: string };

/** GenAI looks at a drawing and says what it has, what is missing and what to do next. */
export function DrawingCheck({ code, scene, prompt, strokes }: { code: string; scene: number; prompt: string; strokes: Stroke[] }) {
  const [out, setOut] = useState<Check | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function run() {
    setBusy(true); setError(""); setOut(null);
    try {
      setOut(await api<Check>(`/api/classrooms/${code}/sketch-check`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scene, prompt: prompt.slice(0, 160), image: toJpeg(strokes) }) }));
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <div>
      <button type="button" onClick={run} disabled={busy || !strokes.length} className="btn">{busy ? <><Spinner /> Looking at your drawing</> : out ? "Check it again" : "Check my drawing"}</button>
      <div aria-live="polite">
        {error && <p className="mt-3 text-bad" role="alert">{error}</p>}
        {out && (
          <div className="rise mt-5 space-y-4">
            <p className="text-[1.15rem] font-semibold leading-snug">{out.next}</p>
            {out.got.length > 0 && <div><p className="text-soft">You got</p><ul>{out.got.map((g) => <li key={g} className="flex gap-2 py-1"><Icon name="yes" className="mt-1 text-good" />{g}</li>)}</ul></div>}
            {out.missing.length > 0 && <div><p className="text-soft">Still missing</p><ul>{out.missing.map((g) => <li key={g} className="flex gap-2 py-1"><Icon name="plus" className="mt-1 text-warn" />{g}</li>)}</ul></div>}
          </div>
        )}
      </div>
    </div>
  );
}
