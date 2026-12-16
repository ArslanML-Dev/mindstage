"use client";
import { useEffect, useState } from "react";

const STEPS = [
  [0, "Reading your notes"],
  [4, "Gemini is directing the scenes"],
  [14, "Designing visuals and checkpoint quizzes"],
  [24, "Checking every scene against the lesson schema"],
  [32, "Indexing your notes so doubts are answered from them"],
] as const;

/** Honest, time-based progress for the one slow call (lesson generation): shows what the server is doing. */
export default function GenerateProgress() {
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setT((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const current = STEPS.filter(([at]) => t >= at).length - 1;
  return (
    <div className="space-y-3 rounded-xl border border-line bg-ink/60 p-5" role="status" aria-live="polite">
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold">Building your lesson</span>
        <span className="tabular-nums text-mist">{t}s</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-spot transition-all duration-1000"
          style={{ width: `${Math.min(95, (t / 40) * 100)}%` }} />
      </div>
      <ol className="space-y-1.5 text-sm">
        {STEPS.map(([, label], i) => (
          <li key={label} className={`flex items-center gap-2 transition-colors ${i < current ? "text-mist" : i === current ? "text-paper" : "text-mist/40"}`}>
            <span className="w-4 text-center">{i < current ? "✓" : i === current ? <Spinner /> : "·"}</span>
            {label}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return <span className={`inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-spot border-t-transparent ${className}`} aria-hidden />;
}
