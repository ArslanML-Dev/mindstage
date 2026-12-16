"use client";
import { useEffect, useState } from "react";
import { Spinner } from "./GenerateProgress";
import { api, type ExplainOut, type ExplainStyle } from "@/lib/api";

const STYLES: [ExplainStyle, string, string][] = [
  ["simpler", "🧒", "Simpler"],
  ["example", "🏏", "Real example"],
  ["exam", "📝", "Exam answer"],
];

/** GenAI: the student asks Gemini to re-explain the current scene in another way, grounded in the notes. */
export default function ExplainBox({ code, scene }: { code: string; scene: number }) {
  const [style, setStyle] = useState<ExplainStyle | null>(null);
  const [out, setOut] = useState<ExplainOut | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cache, setCache] = useState<Record<string, ExplainOut>>({});

  useEffect(() => { setOut(null); setStyle(null); setError(""); }, [scene]);

  async function run(s: ExplainStyle) {
    setStyle(s);
    setError("");
    const key = `${scene}-${s}`;
    if (cache[key]) { setOut(cache[key]); return; }
    setBusy(true);
    setOut(null);
    try {
      const r = await api<ExplainOut>(`/api/classrooms/${code}/explain`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scene, style: s }),
      });
      setCache((c) => ({ ...c, [key]: r }));
      setOut(r);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold">Didn&apos;t click? Explain it another way</h3>
          <p className="text-xs text-mist">Gemini re-explains this scene for you, only from your teacher&apos;s notes.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {STYLES.map(([s, emoji, label]) => (
            <button key={s} onClick={() => run(s)} disabled={busy}
              className={`press rounded-full border px-3 py-1.5 text-sm disabled:opacity-60 ${style === s ? "border-spot bg-spot/15 text-paper" : "border-line text-mist hover:border-spot hover:text-paper"}`}>
              <span aria-hidden>{emoji}</span> {label}
            </button>
          ))}
        </div>
      </div>
      {busy && (
        <div className="mt-4 space-y-2" aria-label="Writing explanation">
          <div className="flex items-center gap-2 text-xs text-mist"><Spinner /> Writing a new explanation…</div>
          <div className="shimmer h-3 w-11/12" /><div className="shimmer h-3 w-4/5" /><div className="shimmer h-3 w-2/3" />
        </div>
      )}
      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      {out && !busy && (
        <div key={`${scene}-${out.style}`} className="fade-up mt-4 whitespace-pre-line rounded-xl border border-spot/30 bg-spot/5 p-4 leading-relaxed">
          {out.text}
        </div>
      )}
    </section>
  );
}
