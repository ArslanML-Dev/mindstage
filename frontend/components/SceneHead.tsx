"use client";
import SolidView, { skyOf } from "./SolidView";
import TeachNav from "./TeachNav";
import type { Model } from "@/lib/models";
import type { V3 } from "@/lib/solid";

const MIDDLE: V3 = [0, 0, 0.86];

/** The dark top of a page: what the person came to do on the left, a model on the right that can be turned while they think. */
export default function SceneHead({ model, clarity = 1, labels = false, teach = false, children }: { model: Model; clarity?: number; labels?: boolean; teach?: boolean; children: React.ReactNode }) {
  return (
    <section className="night under-header bleed print:hidden" style={{ ...skyOf(model), "--gx": "76%" } as React.CSSProperties}>
      {teach && <TeachNav />}
      <div className="scene-head">
        <div className="min-w-0">{children}</div>
        <SolidView model={model} clarity={0.64 + 0.36 * clarity /* below this the shape can no longer be guessed */} labels={labels} shift={MIDDLE} count={56000} open={model.cutFrom === undefined ? 0 : 1} className="scene-model" />
      </div>
    </section>
  );
}
