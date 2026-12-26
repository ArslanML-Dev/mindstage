"use client";
import { useEffect, useRef, useState } from "react";
import { DrawingCheck, DrawPad } from "./DrawPad";
import Icon from "./Icon";
import type { Scene } from "@/lib/api";
import type { Stroke } from "@/lib/ink";

/** Draw the idea with its picture hidden, then bring the picture back under the ink and see what was forgotten. */
export default function MemoryDraw({ code, index, scene }: { code: string; index: number; scene: Scene }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false), [strokes, setStrokes] = useState<Stroke[]>([]), [seen, setSeen] = useState(false);
  useEffect(() => { setStrokes([]); setSeen(false); }, [scene]);
  useEffect(() => { const d = dialog.current; if (open && d && !d.open) d.showModal(); }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-2"><Icon name="pen" />Draw it from memory</button>
      {open && (
        <dialog ref={dialog} onClose={() => setOpen(false)} aria-labelledby="memory-title" className="pad-dialog">
          <div className="mx-auto grid max-w-[1240px] gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <div className="order-2 lg:order-1"><DrawPad strokes={strokes} onStrokes={setStrokes} visual={seen ? scene.visual : null} label="Your sheet" /></div>
            <div className="order-1 lg:order-2">
              <div className="flex items-start justify-between gap-4">
                <h2 id="memory-title" className="!text-[clamp(1.4rem,2.6vw,2.1rem)]">{scene.title}</h2>
                <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="icon-btn"><Icon name="close" /></button>
              </div>
              <p className="mt-2 text-soft">{seen ? "What did you leave out? Add it on top." : "Draw what you remember and name the parts. Neatness doesn't matter."}</p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button type="button" onClick={() => setSeen(!seen)} disabled={!strokes.length} className="btn-2">{seen ? "Hide the picture" : "Show the real picture"}</button>
              </div>
              <div className="mt-3"><DrawingCheck code={code} scene={index} prompt="" strokes={strokes} /></div>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
