"use client";
import { useMemo } from "react";
import SolidView, { paperOf } from "./SolidView";
import type { ModelVisual } from "@/lib/api";
import { lessonModel } from "@/lib/models";
import { useHindi } from "@/lib/saved";
import type { V3 } from "@/lib/solid";

const MIDDLE: V3 = [0, 0, 0.8];

/** A 3D model as the picture of one idea: it carries the names of the parts the lesson teaches, and comes close to the one being talked about. */
export default function ModelPicture({ v, focus, onFocus, upto, hide, still = false }: { hide?: boolean; v: ModelVisual; focus: number; onFocus: (part: number) => void; upto: number; still?: boolean }) {
  const [hi] = useHindi(), found = useMemo(() => lessonModel(v), [v]);
  if (!found) return null;
  const { model, at } = found, taught = at.slice(0, upto === Infinity ? undefined : upto + 1);
  return (
    <div className="paper model-pic" style={paperOf(model)}>
      <SolidView model={model} hi={hi} focus={focus >= 0 ? at[focus] ?? -1 : -1} onFocus={(part) => { const i = taught.indexOf(part); if (part < 0 || i >= 0) onFocus(i); }}
        open={model.begin ?? 0} lab={model.lab?.start} only={taught} labels={!hide} shift={MIDDLE} still={still} className="!absolute inset-2.5" />
      {model.night && <p className="pointer-events-none absolute bottom-3.5 right-4 z-[1] text-[11px] text-soft">Surfaces: Solar System Scope, CC BY 4.0</p>}
    </div>
  );
}
