"use client";
import { useEffect, useMemo, useState } from "react";
import Chart from "./Chart";
import GrainView from "./GrainView";
import NotePage from "./NotePage";
import Sheet from "./Sheet";
import { figureNamed } from "@/lib/figures";
import { modelFor } from "@/lib/models";
import type { V3 } from "@/lib/solid";
import type { NotePageData } from "@/lib/useNotePage";

const MIDDLE: V3 = [0, 0, 0.8];

const STEPS = [[0, "Reading what you gave it"], [5, "Writing the lesson"], [10, "Drawing the first pictures"], [18, "Opening on the first ideas in a moment"],
  [35, "Taking longer than usual. Still working"]] as const;

/** Honest, time-based progress for the one slow call: `k` rises toward 1 but never claims to be finished. */
export function useMaking(on: boolean) {
  const [t, setT] = useState(0);
  useEffect(() => {
    setT(0);
    if (!on) return;
    const id = setInterval(() => setT((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [on]);
  return { step: [...STEPS].reverse().find(([at]) => t >= at)![1], k: 1 - Math.exp(-t / 12) };
}

export function MakingText({ title, step, k }: { title: string; step: string; k: number }) {
  return (
    <div className="grid justify-items-start gap-3" role="status" aria-live="polite">
      <h2 className="big line-clamp-3 max-w-2xl">{title}</h2>
      <p className="lead">{step}</p>
      <div className="mt-1 h-2.5 w-[min(420px,80vw)] overflow-hidden rounded-[2px] bg-line"><i className="block h-full origin-left bg-main transition-transform duration-1000 ease-linear" style={{ transform: `scaleX(${k})` }} /></div>
    </div>
  );
}

/** A lesson being made: its grains start scattered and settle as the work goes on. With the teacher's own `page`, the class can start on that. */
export default function GenerateProgress({ title = "Your lesson", page }: { title?: string; page?: NotePageData | null }) {
  const { step, k } = useMaking(true), figure = useMemo(() => figureNamed(title), [title]), model = modelFor(title);
  if (page) return (
    <div className="grid items-center gap-8 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-12">
      <div><MakingText title={title} step={step} k={k} /><p className="mt-5 text-soft">Start with your first page. The board opens by itself.</p></div>
      <Sheet strokes={[]} label="The first page of your notes" className="sheet-page"><NotePage note={{ page, problem: "" }} /></Sheet>
    </div>
  );
  if (model) return (
    <section className="painted under-header bleed">
      <div className="scene-head">
        <div className="min-w-0"><MakingText title={title} step={step} k={k} /></div>
        <Chart model={model} shift={MIDDLE} clarity={0.12 + k * 0.7} />
      </div>
      <div className="dado" />
    </section>
  );
  return (
    <div className="grid items-center gap-8 py-10 lg:grid-cols-2 lg:gap-20">
      <MakingText title={title} step={step} k={k} />
      <GrainView figure={figure} clarity={k * 0.8} speed={0.05} live count={9000} className="aspect-square w-full max-w-[520px]" />
    </div>
  );
}
