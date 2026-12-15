"use client";
import { useState } from "react";
import { Spinner } from "./GenerateProgress";
import { api, type InsightsOut } from "@/lib/api";

/** GenAI: one click turns the class's quiz answers, doubts and "I'm lost" signals into a re-teach plan. */
export default function InsightsPanel({ code, token }: { code: string; token: string }) {
  const [data, setData] = useState<InsightsOut | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    setBusy(true);
    setError("");
    try {
      setData(await api<InsightsOut>(`/api/classrooms/${code}/insights`, { method: "POST", headers: { "x-teacher-token": token } }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const ins = data?.insights;
  return (
    <section className="rounded-2xl border border-sky/40 bg-gradient-to-br from-sky/10 via-panel to-panel p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky">AI teaching assistant</p>
          <h3 className="mt-1 text-2xl">After-class insights</h3>
          <p className="mt-1 max-w-xl text-sm text-mist">
            Gemini reads every checkpoint answer, doubt and &ldquo;I&apos;m lost&rdquo; signal from this class and tells you what to re-teach.
          </p>
        </div>
        <button onClick={run} disabled={busy}
          className="press inline-flex items-center gap-2 rounded-full bg-sky px-5 py-2.5 font-semibold text-ink hover:bg-white disabled:opacity-60">
          {busy ? <><Spinner className="border-ink border-t-transparent" /> Analysing…</> : data ? "↻ Refresh insights" : "✨ Generate insights"}
        </button>
      </div>
      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
      {busy && !data && (
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => <div key={i} className="shimmer h-20" />)}
        </div>
      )}
      {data && ins && (
        <div className={`mt-6 space-y-6 ${busy ? "opacity-60" : ""}`}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Class accuracy" value={data.accuracy === null ? "—" : `${Math.round(data.accuracy * 100)}%`} i={0} />
            <Stat label="Checkpoint answers" value={String(data.answers)} i={1} />
            <Stat label="Students who answered" value={String(data.students)} i={2} />
          </div>
          <p className="fade-up font-display text-xl leading-snug">{ins.headline}</p>
          <div className="grid gap-5 lg:grid-cols-2">
            {ins.struggled.length > 0 && (
              <Block title="Where they struggled" tone="text-warn">
                {ins.struggled.map((s, i) => (
                  <li key={i} className="fade-up rounded-xl border border-line bg-ink/50 p-3" style={{ "--i": i } as React.CSSProperties}>
                    <p className="font-semibold">{s.concept}</p>
                    {s.evidence && <p className="mt-1 text-sm text-mist">{s.evidence}</p>}
                    {s.fix && <p className="mt-1 text-sm"><span className="text-sky">Fix:</span> {s.fix}</p>}
                  </li>
                ))}
              </Block>
            )}
            <Block title="Plan for next class" tone="text-sky">
              {ins.next_class.map((a, i) => (
                <li key={i} className="fade-up flex gap-3 rounded-xl border border-line bg-ink/50 p-3" style={{ "--i": i } as React.CSSProperties}>
                  <span className="font-display font-bold text-sky">{i + 1}</span><span>{a}</span>
                </li>
              ))}
            </Block>
            {ins.went_well.length > 0 && (
              <Block title="What landed" tone="text-good">
                {ins.went_well.map((w, i) => <li key={i} className="fade-up text-sm" style={{ "--i": i } as React.CSSProperties}>✓ {w}</li>)}
              </Block>
            )}
            {ins.doubt_themes.length > 0 && (
              <Block title="What they asked about" tone="text-mist">
                {ins.doubt_themes.map((d, i) => (
                  <li key={i} className="fade-up flex justify-between gap-3 text-sm" style={{ "--i": i } as React.CSSProperties}>
                    <span>{d.theme}</span><span className="text-mist">×{d.count}</span>
                  </li>
                ))}
              </Block>
            )}
          </div>
          <p className="text-xs text-mist">Engine: {data.engine}{data.engine === "demo" ? " (rule-based stand-in; add GEMINI_API_KEY for the AI report)" : ""}</p>
        </div>
      )}
    </section>
  );
}

function Stat({ label, value, i }: { label: string; value: string; i: number }) {
  return (
    <div className="fade-up rounded-xl border border-line bg-ink/50 p-4" style={{ "--i": i } as React.CSSProperties}>
      <p className="font-display text-3xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-mist">{label}</p>
    </div>
  );
}

function Block({ title, tone, children }: { title: string; tone: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className={`mb-2 text-sm font-semibold uppercase tracking-wider ${tone}`}>{title}</h4>
      <ul className="space-y-2">{children}</ul>
    </div>
  );
}
