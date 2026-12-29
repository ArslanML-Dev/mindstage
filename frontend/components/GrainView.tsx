"use client";
import { useEffect, useRef } from "react";
import { Grains, type Figure, type Frame } from "@/lib/grains";

type Props = {
  figure: Figure; clarity?: number; count?: number; focus?: number; upto?: number; limit?: number | null; speed?: number; size?: number;
  start?: number; live?: boolean; box?: (w: number, h: number) => Frame; className?: string; style?: React.CSSProperties; label?: string;
};

/** A figure in grains. It gathers from `start` to `clarity` when it first comes into view, and moves when either changes. */
export default function GrainView({ figure, clarity = 1, count = 4000, focus = -1, upto = Infinity, limit = null, speed = 1.1, size = 1, start = 0, live, box, className = "", style, label }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), grains = useRef<Grains | null>(null);
  useEffect(() => {
    const few = window.innerWidth <= 860 ? 0.55 : 1; // a phone's canvas is smaller, and so is its battery
    const g = new Grains(canvas.current!, { figure, count: Math.round(count > 2500 ? count * few : count), start, live, size, box });
    grains.current = g;
    return () => { g.destroy(); grains.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- made once; the effects below move it
  useEffect(() => { grains.current?.show(figure); }, [figure]);
  useEffect(() => { grains.current?.clear(clarity, speed); }, [clarity, speed]);
  useEffect(() => { const g = grains.current; if (g) { g.focus = focus; g.upto = upto; g.limit = limit; g.box = box; g.wake(); } }, [focus, upto, limit, box]);
  return <canvas ref={canvas} className={`block ${className}`} style={style} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} />;
}
