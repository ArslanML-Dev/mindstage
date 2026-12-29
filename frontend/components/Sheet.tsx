"use client";
import { useLayoutEffect, useRef, useState } from "react";
import InkCanvas from "./InkCanvas";
import Visual from "./Visual";
import type { Visual as V } from "@/lib/api";
import { W, type Ink, type Stroke } from "@/lib/ink";

type Props = { visual?: V | null; strokes: Stroke[]; ink?: Ink | null; onAdd?: (s: Stroke) => void; onErase?: (s: Stroke[]) => void;
  focus?: number; onFocus?: (part: number) => void; quiet?: boolean; upto?: number; children?: React.ReactNode; label: string; className?: string };

/**
 * A 4:3 page of the whiteboard: a lesson's picture (or nothing) with ink on top. The picture is always laid out at the
 * same size and then scaled, so its parts sit under the same ink on a phone and on the board. `children` lie under the ink, laid out in the same units.
 */
export default function Sheet({ visual, strokes, ink, onAdd, onErase, focus, onFocus, quiet, upto, children, label, className = "" }: Props) {
  const box = useRef<HTMLDivElement>(null), pic = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0), [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    const el = box.current!, inner = pic.current;
    const read = () => { setScale(el.clientWidth / W); if (inner) setFit(Math.min(1, 860 / Math.max(1, inner.offsetHeight))); };
    read();
    const o = new ResizeObserver(read);
    o.observe(el);
    if (inner) o.observe(inner);
    return () => o.disconnect();
  }, [visual]);
  return (
    <div ref={box} role="group" aria-label={label} className={`sheet ${className}`}>
      {visual && (
        <div className="absolute left-0 top-0 h-[900px] w-[1200px] origin-top-left" style={{ transform: `scale(${scale})` }}>
          <div className="grid h-full w-[900px] place-items-center"><div ref={pic} className="sheet-pic" style={{ transform: `scale(${fit})` }}><Visual v={visual} focus={focus} onFocus={onFocus} upto={upto} /></div></div>
        </div>
      )}
      {children && <div className="absolute left-0 top-0 h-[900px] w-[1200px] origin-top-left" style={{ transform: `scale(${scale})` }}>{children}</div>}
      <InkCanvas strokes={strokes} ink={ink} onAdd={onAdd} onErase={onErase} quiet={quiet} />
    </div>
  );
}
