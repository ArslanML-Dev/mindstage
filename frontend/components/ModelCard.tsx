"use client";
import Link from "next/link";
import { useRef } from "react";
import { ChartName, Cord } from "./Chart";
import { say, type Model } from "@/lib/models";
import { paperOf } from "./SolidView";

/** A model as a chart on its nail. It swings a little under the hand that touches it. */
export default function ModelCard({ model, hi = false, className = "" }: { model: Model; hi?: boolean; className?: string }) {
  const card = useRef<HTMLAnchorElement>(null);
  function swing(e: React.PointerEvent) {
    const el = card.current!, r = el.getBoundingClientRect();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.add("is-held");
    el.style.transform = `rotate(${((0.5 - (e.clientX - r.left) / r.width) * 2.4).toFixed(2)}deg)`;
  }
  function rest() { card.current!.classList.remove("is-held"); card.current!.style.transform = ""; }
  return (
    <Link ref={card} href={`/explore/${model.id}`} draggable={false} onPointerMove={swing} onPointerLeave={rest} onPointerCancel={rest} onPointerUp={(e) => e.pointerType !== "mouse" && rest()} className={`chart paper chart-card ${className}`} style={paperOf(model)}>
      <Cord />
      <span className="chart-sheet">
        <ChartName model={model} />
        {/* eslint-disable-next-line @next/next/no-img-element -- a ready-made picture of the right size */}
        <img src={`/models/${model.id}.webp`} alt="" width={640} height={640} loading="lazy" draggable={false} />
        <span className="chart-line" lang={hi ? "hi" : undefined}>{say(model.line, hi)}</span>
      </span>
    </Link>
  );
}
