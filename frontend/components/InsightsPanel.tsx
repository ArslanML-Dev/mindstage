"use client";
import { useState } from "react";
import { Spinner } from "./GenerateProgress";
import { api, type InsightsOut } from "@/lib/api";

/** One click turns the class's answers, questions and "I'm lost" signals into a re-teach plan. */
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
    <section>
      <h2 className="!text-[1.6rem]">After the class</h2>
      <p className="mt-1 text-soft">What to go over again, from this class&apos;s answers, questions and “I&apos;m lost” taps.</p>
      <button onClick={run} disabled={busy} className="btn-2 mt-4">{busy ? <><Spinner /> Reading the answers</> : data ? "Update it" : "Look at how it went"}</button>
      {error && <p className="mt-3 text-bad" role="alert">{error}</p>}
      {data && ins && (
        <div className={`rise mt-6 space-y-6 ${busy ? "opacity-60" : ""}`}>
          <div>
            <p className="text-[1.25rem] font-semibold leading-snug tracking-tight">{ins.headline}</p>
            <p className="mt-2 text-soft">{data.accuracy === null ? "No answers yet." : `${Math.round(data.accuracy * 100)}% right, from ${data.answers} answers by ${data.students} student${data.students === 1 ? "" : "s"}.`}</p>
          </div>
          {ins.struggled.length > 0 && <Block title="Where they struggled">{ins.struggled.map((s, i) => <li key={i}><b>{s.concept}</b>{s.evidence && <span className="block text-soft">{s.evidence}</span>}{s.fix && <span className="block">{s.fix}</span>}</li>)}</Block>}
          <Block title="Next class">{ins.next_class.map((a, i) => <li key={i}>{a}</li>)}</Block>
          {ins.went_well.length > 0 && <Block title="What they understood">{ins.went_well.map((w, i) => <li key={i}>{w}</li>)}</Block>}
          {ins.doubt_themes.length > 0 && <Block title="What they asked about">{ins.doubt_themes.map((d, i) => <li key={i}>{d.theme} <span className="text-soft">({d.count})</span></li>)}</Block>}
          {data.engine === "demo" && <p className="text-[15px] text-soft">Worked out from the answers alone, without AI.</p>}
        </div>
      )}
    </section>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return <div><h3>{title}</h3><ul className="mt-1 [&>li]:border-b [&>li]:border-line [&>li]:py-3 [&>li:last-child]:border-0">{children}</ul></div>;
}
