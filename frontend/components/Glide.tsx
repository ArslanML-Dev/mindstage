"use client";
import { useLayoutEffect, useRef } from "react";

const was: Record<string, [number, number, number, number]> = {}; // where a row's marker last stood, so it can glide on from there on the next page

/** A row of tabs with one marker that glides to the chosen one. The chosen one is whichever child says it is current or pressed. */
export default function Glide({ name, className = "", children, ...rest }: { name?: string; className?: string; children: React.ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  const row = useRef<HTMLDivElement>(null), mark = useRef<HTMLElement>(null), placed = useRef(false);
  useLayoutEffect(() => {
    const el = row.current!, m = mark.current!;
    const place = (glide: boolean) => {
      const on = el.querySelector<HTMLElement>('[aria-current="page"], [aria-pressed="true"]');
      m.style.opacity = on ? "1" : "0";
      if (!on) { placed.current = false; return; }
      const to: [number, number, number, number] = [on.offsetLeft, on.offsetTop, on.offsetWidth, on.offsetHeight];
      const put = ([x, y, w, h]: typeof to) => { m.style.transform = `translate(${x}px, ${y}px)`; m.style.width = `${w}px`; m.style.height = `${h}px`; };
      if (!glide || !placed.current) { m.style.transition = "none"; put((!placed.current && name && was[name]) || to); m.getBoundingClientRect(); m.style.transition = ""; }
      put(to); placed.current = true;
      if (name) was[name] = to;
    };
    place(true);
    const size = new ResizeObserver(() => place(false));
    size.observe(el);
    return () => size.disconnect();
  });
  return <div ref={row} className={`glide ${className}`} {...rest}><i ref={mark} className="glide-mark" aria-hidden />{children}</div>;
}
