"use client";
import SolidView, { paperOf } from "./SolidView";
import { say, type Model } from "@/lib/models";

/** The two cords and the nail a chart hangs from. */
export const Cord = () => <svg className="chart-cord" viewBox="0 0 300 34" preserveAspectRatio="none" aria-hidden><path d="M0 34L150 3 300 34" vectorEffect="non-scaling-stroke" /></svg>;

/** A name as school charts print it: in English and in Hindi. */
export const ChartName = ({ model }: { model: Model }) => <span className="chart-name"><span lang="en">{say(model.name, false)}</span>{say(model.name, true) !== say(model.name, false) && <span lang="hi">{say(model.name, true)}</span>}</span>;

/** A printed wall chart whose picture is alive: it turns, and the lines to its parts turn with it. */
export default function Chart({ model, named = true, className = "", ...view }: { model: Model; named?: boolean } & React.ComponentProps<typeof SolidView>) {
  return (
    <figure className={`chart paper ${className}`} style={paperOf(model)}>
      <Cord />
      <div className="chart-sheet">
        {named && <figcaption className="contents"><ChartName model={model} /></figcaption>}
        <SolidView model={model} {...view} />
      </div>
    </figure>
  );
}
