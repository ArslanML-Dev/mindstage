"use client";
import { useMemo } from "react";
import GrainView from "./GrainView";
import type { Visual } from "@/lib/api";
import { figureNamed } from "@/lib/figures";
import { pictureOf } from "@/lib/visualFigure";

/** The picture a topic had in class, as sharp as the student (or the class) is on it. */
export default function TopicPicture({ name, visual, clarity, count = 1600, className = "", label, start }: { name: string; visual?: Visual | null; clarity: number; count?: number; className?: string; label?: string; start?: number }) {
  const figure = useMemo(() => (visual ? pictureOf(visual).figure : figureNamed(name)), [name, visual]);
  // eslint-disable-next-line @next/next/no-img-element -- a small ready-made picture
  if (visual?.type === "model") return <img src={`/models/${visual.id}.webp`} alt={label ?? ""} loading="lazy" className={`aspect-square w-full rounded-md object-cover ${className}`} />;
  return <GrainView figure={figure} clarity={clarity} count={count} speed={0.8} start={start} className={`aspect-square w-full ${className}`} label={label} />;
}
