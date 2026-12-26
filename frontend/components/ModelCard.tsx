"use client";
import Link from "next/link";
import { useRef } from "react";
import { say, type Model } from "@/lib/models";
import { skyOf } from "./SolidView";

/** A model's picture, name and one line. The card leans towards the hand that touches or drags it. */
export default function ModelCard({ model, hi = false, className = "" }: { model: Model; hi?: boolean; className?: string }) {
  const card = useRef<HTMLAnchorElement>(null);
  function lean(e: React.PointerEvent) {
    const el = card.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5, held = e.buttons ? 1.5 : 1;
    el.classList.add("is-held");
    el.style.transform = `perspective(900px) rotateX(${(-y * 9 * held).toFixed(2)}deg) rotateY(${(x * 11 * held).toFixed(2)}deg)`;
  }
  function rest() { card.current!.classList.remove("is-held"); card.current!.style.transform = ""; }
  return (
    <Link ref={card} href={`/explore/${model.id}`} draggable={false} onPointerMove={lean} onPointerLeave={rest} onPointerCancel={rest} onPointerUp={(e) => e.pointerType !== "mouse" && rest()} className={`poster ${className}`} style={skyOf(model)} lang={hi ? "hi" : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a ready-made picture of the right size */}
      <img src={`/models/${model.id}.webp`} alt="" width={640} height={800} loading="lazy" draggable={false} />
      <span className="poster-words"><b className="block text-[1.35rem] font-semibold leading-tight tracking-tight">{say(model.name, hi)}</b><span className="mt-1 block text-[15px] leading-snug text-white/80">{say(model.line, hi)}</span></span>
    </Link>
  );
}
