"use client";
import { useEffect, useMemo, useState } from "react";
import GrainView from "./GrainView";
import SolidView, { skyOf } from "./SolidView";
import { figureNamed } from "@/lib/figures";
import { modelFor } from "@/lib/models";
import type { V3 } from "@/lib/solid";

const ABOVE: V3 = [0, 0.14, 0.62];

const STEPS = [[0, "Reading what you gave it"], [5, "Writing the lesson"], [14, "Drawing a picture for each idea"], [24, "Writing questions for the class"],
  [34, "Checking everything before you see it"], [55, "Taking longer than usual. Still working"]] as const;

/** Honest, time-based progress for the one slow call: `k` rises toward 1 but never claims to be finished. */
export function useMaking(on: boolean) {
  const [t, setT] = useState(0);
  useEffect(() => {
    setT(0);
    if (!on) return;
    const id = setInterval(() => setT((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [on]);
  return { step: [...STEPS].reverse().find(([at]) => t >= at)![1], k: 1 - Math.exp(-t / 22) };
}

export function MakingText({ title, step, k }: { title: string; step: string; k: number }) {
  return (
    <div className="grid justify-items-center gap-2 text-center" role="status" aria-live="polite">
      <h2 className="line-clamp-2 max-w-2xl">{title}</h2>
      <p className="text-soft">{step}</p>
      <div className="mt-1 h-1.5 w-[min(320px,70vw)] overflow-hidden rounded-full bg-line"><i className="block h-full origin-left bg-main transition-transform duration-1000 ease-linear" style={{ transform: `scaleX(${k})` }} /></div>
    </div>
  );
}

/** A lesson being made: its grains start scattered and settle as the work goes on. */
export default function GenerateProgress({ title = "Your lesson" }: { title?: string }) {
  const { step, k } = useMaking(true), figure = useMemo(() => figureNamed(title), [title]), model = modelFor(title);
  if (model) return (
    <section className="hero is-making night bleed" style={skyOf(model)}>
      <SolidView model={model} shift={ABOVE} clarity={0.12 + k * 0.7} className="!absolute inset-0" />
      <div className="absolute inset-x-5 bottom-[max(9%,104px)]"><MakingText title={title} step={step} k={k} /></div>
    </section>
  );
  return (
    <div className="py-4">
      <GrainView figure={figure} clarity={k * 0.8} speed={0.05} live count={9000} className="mx-auto aspect-square w-[min(440px,84vw)]" />
      <MakingText title={title} step={step} k={k} />
    </div>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return <span className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} aria-hidden />;
}
