"use client";
import { useLayoutEffect, useRef, useState } from "react";
import InkCanvas from "./InkCanvas";
import Visual from "./Visual";
import type { Visual as V } from "@/lib/api";
import { W, WIDE, type Ink, type Stroke } from "@/lib/ink";

type Props = { visual?: V | null; strokes: Stroke[]; ink?: Ink | null; onAdd?: (s: Stroke) => void; onErase?: (s: Stroke[]) => void;
  focus?: number; onFocus?: (part: number) => void; quiet?: boolean; upto?: number; children?: React.ReactNode; label: string; className?: string;
  /** a 16:9 sheet for the big board, and the words that stand beside its picture */ wide?: boolean; words?: React.ReactNode };

/** Something laid out at its own size and made smaller only if it is taller than the sheet. */
function Fit({ className, room, children }: { className: string; room: number; children: React.ReactNode }) {
  const el = useRef<HTMLDivElement>(null), [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    const read = () => setFit(Math.min(1, room / Math.max(1, el.current!.offsetHeight))), o = new ResizeObserver(read);
    read();
    o.observe(el.current!);
    return () => o.disconnect();
  }, [room]);
  return <div ref={el} className={className} style={{ transform: `scale(${fit})` }}>{children}</div>;
}

/**
 * A page of the whiteboard: a lesson's picture (or nothing) with ink on top. The picture is always laid out at the
 * same size and then scaled, so its parts sit under the same ink on a phone and on the board. `children` lie under the ink, laid out in the same units.
 */
export default function Sheet({ visual, strokes, ink, onAdd, onErase, focus, onFocus, quiet, upto, children, label, className = "", wide = false, words }: Props) {
  const box = useRef<HTMLDivElement>(null), [scale, setScale] = useState(0), w = wide ? WIDE : W;
  useLayoutEffect(() => {
    const el = box.current!, read = () => setScale(el.clientWidth / w), o = new ResizeObserver(read);
    read();
    o.observe(el);
    return () => o.disconnect();
  }, [w]);
  const layer = { className: "absolute left-0 top-0 h-[900px] origin-top-left", style: { width: w, transform: `scale(${scale})` } };
  return (
    <div ref={box} role="group" aria-label={label} className={`sheet ${wide ? "sheet-wide" : ""} ${className}`}>
      {visual && (
        <div {...layer}>
          <div className="absolute inset-y-0 left-0 grid w-[900px] place-items-center"><Fit className="sheet-pic" room={860}><Visual v={visual} focus={focus} onFocus={onFocus} upto={upto} still /></Fit></div>
          {wide && words && <div className="absolute inset-y-0 left-[930px] grid w-[620px] items-center"><Fit className="sheet-words" room={840}>{words}</Fit></div>}
        </div>
      )}
      {children && <div {...layer}>{children}</div>}
      <InkCanvas strokes={strokes} ink={ink?.tool === "hand" ? null : ink} onAdd={onAdd} onErase={onErase} quiet={quiet} w={w} />
    </div>
  );
}
