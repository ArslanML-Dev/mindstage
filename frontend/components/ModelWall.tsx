"use client";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import SolidView, { paperOf } from "./SolidView";
import { say, type Model } from "@/lib/models";
import { useHindi } from "@/lib/saved";
import { inkOf, type V3 } from "@/lib/solid";

const MIDDLE: V3 = [0, 0.1, 0.62];

/** The 3D model that belongs to a lesson, over the whole screen, while the lesson waits underneath. */
export default function ModelWall({ model, onClose }: { model: Model; onClose: () => void }) {
  const [hi, setHi] = useHindi(), [focus, setFocus] = useState(-1), [open, setOpen] = useState(model.begin ?? 0), [lab, setLab] = useState(model.lab?.start ?? 0.5);
  useEffect(() => { // while this is open its keys must not turn the lesson underneath
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
      else if ([" ", "PageDown", "PageUp", "ArrowLeft", "ArrowRight"].includes(e.key)) e.stopPropagation();
    };
    document.addEventListener("keydown", keys);
    return () => document.removeEventListener("keydown", keys);
  }, [onClose]);
  const part = model.parts[focus];
  return (
    <div className="paper wall model-wall !p-0" role="dialog" aria-modal aria-label={say(model.name, hi)} lang={hi ? "hi" : undefined} style={paperOf(model)}>
      <SolidView model={model} hi={hi} focus={focus} onFocus={setFocus} open={open} lab={lab} labels hold shift={MIDDLE} count={84000} className="!absolute inset-0" />
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-[clamp(16px,2.4vw,40px)]">
        <h2 className="!text-[clamp(1.6rem,3vw,3.4rem)]">{say(model.name, hi)}</h2>
        <div className="pointer-events-auto flex gap-1">
          <button type="button" onClick={() => setHi(!hi)} className="tool font-semibold" lang={hi ? "en" : "hi"}>{hi ? "English" : "हिंदी"}</button>
          <button type="button" onClick={onClose} autoFocus className="tool"><Icon name="close" />{hi ? "पाठ पर लौटें" : "Back to the lesson"}</button>
        </div>
      </header>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 grid justify-items-center gap-3 px-5 pb-[clamp(14px,2.4vw,36px)] text-center">
        <p className="min-h-[2lh] max-w-[34em] text-[clamp(1.05rem,1.6vw,2rem)] leading-snug" aria-live="polite">{part ? <><b style={{ color: inkOf(part.colour) }}>{say(part.name, hi)}</b><br />{say(part.fact, hi)}</> : <span className="text-soft">{hi ? "घुमाने के लिए खींचें। किसी भाग को छुएँ।" : "Drag to turn. Tap a part."}</span>}</p>
        <div className="pointer-events-auto flex w-full max-w-2xl gap-8 text-left">
          {model.open && <label className="block flex-1"><b className="font-semibold">{say(model.open, hi)}</b><input type="range" min={0} max={100} value={open * 100} onChange={(e) => setOpen(+e.target.value / 100)} style={{ "--at": `${open * 100}%` } as React.CSSProperties} /></label>}
          {model.lab && <label className="block flex-1"><b className="font-semibold">{say(model.lab.label, hi)}</b> <span className="text-soft tabular-nums">{model.lab.read ? say(model.lab.read(lab), hi) : ""}</span><input type="range" min={0} max={100} value={lab * 100} onChange={(e) => setLab(+e.target.value / 100)} style={{ "--at": `${lab * 100}%` } as React.CSSProperties} /></label>}
        </div>
      </div>
    </div>
  );
}
