import Visual from "./Visual";
import type { Scene } from "@/lib/api";

export default function SceneView({ scene, index, total }: { scene: Scene; index: number; total: number }) {
  return (
    <article key={index} className="scene-in space-y-6">
      <div className="flex gap-1.5" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${i <= index ? "bg-sky" : "bg-line"}`} />
        ))}
      </div>
      <div className="grid gap-8 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-sky">Scene {index + 1} of {total}</p>
          <h2 className="mt-2 font-display text-4xl leading-tight">{scene.title}</h2>
          <p className="fade-up mt-5 text-lg leading-relaxed text-[#e3eaf4]" style={{ "--i": 1 } as React.CSSProperties}>{scene.story}</p>
          {scene.analogy && (
            <p className="fade-up mt-5 border-l-2 border-sky pl-4 italic text-mist" style={{ "--i": 3 } as React.CSSProperties}>
              Think of it like this: {scene.analogy}
            </p>
          )}
        </div>
        <div className="rounded-2xl border border-line bg-panel/60 p-5 shadow-[0_20px_60px_-30px_rgb(76_194_255/0.4)]">
          <Visual v={scene.visual} />
        </div>
      </div>
    </article>
  );
}
