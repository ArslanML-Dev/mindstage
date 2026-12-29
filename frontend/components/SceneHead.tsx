"use client";
import Chart from "./Chart";
import TeachNav from "./TeachNav";
import type { Model } from "@/lib/models";
import type { V3 } from "@/lib/solid";

const MIDDLE: V3 = [0, 0, 0.88], NARROW: V3 = [0, 0, 0.8];

/** The top of a page: a painted classroom wall, what the person came to do on the left, and a chart to turn while they think. */
export default function SceneHead({ model, clarity = 1, labels = false, named = true, teach = false, children }: { model: Model; clarity?: number; labels?: boolean; named?: boolean; teach?: boolean; children: React.ReactNode }) {
  return (
    <section className="painted under-header bleed print:hidden">
      {teach && <TeachNav />}
      <div className="scene-head">
        <div className="min-w-0">{children}</div>
        <Chart model={model} named={named} clarity={0.64 + 0.36 * clarity /* below this the shape can no longer be guessed */} labels={labels} shift={labels ? NARROW : MIDDLE} count={56000} open={model.cutFrom === undefined ? 0 : 1} />
      </div>
      <div className="dado" />
    </section>
  );
}
