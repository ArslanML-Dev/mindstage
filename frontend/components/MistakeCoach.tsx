"use client";
import { useState } from "react";
import { Spinner } from "./GenerateProgress";
import { api, type CoachOut, type PlanCard } from "@/lib/api";

/** GenAI, only when asked: what the option they picked mixes up, then a new question to check it has cleared. */
export default function MistakeCoach({ card, choice }: { card: PlanCard; choice: number }) {
  const [out, setOut] = useState<CoachOut | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState<number | null>(null);

  async function ask() {
    setBusy(true);
    setError("");
    try {
      setOut(await api<CoachOut>(`/api/classrooms/${card.code}/coach`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lesson_id: card.lesson_id, scene: card.scene, question: card.question, choice }),
      }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!out) {
    return (
      <div>
        <button onClick={ask} disabled={busy} className="press flex items-center gap-2 rounded-full border border-spot px-5 py-2.5 font-semibold text-spot hover:bg-spot hover:text-ink disabled:opacity-60">
          {busy ? <><Spinner /> Looking at your answer…</> : "Why was mine wrong?"}
        </button>
        {error && <p className="mt-2 text-sm text-warn" role="alert">{error}</p>}
      </div>
    );
  }
  const q = out.question;
  return (
    <div className="fade-up border-l-2 border-spot pl-4">
      <p className="leading-relaxed">{out.mixup}</p>
      {q && (
        <div className="mt-4">
          <p className="font-semibold">{q.question}</p>
          <div className="mt-2 grid gap-2">
            {q.options.map((o, i) => (
              <button key={i} onClick={() => setPicked(i)} disabled={picked !== null}
                className={`press rounded-lg border px-4 py-3 text-left ${picked === null ? "border-line hover:border-spot" : i === q.answer_index ? "border-good bg-good/10" : i === picked ? "border-red-400 bg-red-400/10" : "border-line opacity-50"}`}>{o}</button>
            ))}
          </div>
          {picked !== null && <p className={`mt-2 ${picked === q.answer_index ? "text-good" : ""}`} role="status">{picked === q.answer_index ? "That's it. " : "Not yet. "}{q.why}</p>}
        </div>
      )}
      <p className="mt-3 text-xs text-mist">{out.engine === "demo" ? "From the lesson." : "Written by AI from this lesson. Extra practice, not counted in your progress."}</p>
    </div>
  );
}
