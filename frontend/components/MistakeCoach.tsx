"use client";
import { useState } from "react";
import { Spinner } from "./GenerateProgress";
import { Options } from "./QuizCard";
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
        <button type="button" onClick={ask} disabled={busy} className="btn-2">{busy ? <><Spinner /> Looking at your answer</> : "Why was mine wrong?"}</button>
        {error && <p className="mt-2 text-bad" role="alert">{error}</p>}
      </div>
    );
  }
  const q = out.question;
  return (
    <div className="rise rounded-[20px] bg-raise p-5">
      <p className="text-[1.08rem]">{out.mixup}</p>
      {q && (
        <div className="mt-5">
          <h3>{q.question}</h3>
          <Options options={q.options} picked={picked} answer={picked === null ? null : q.answer_index} onPick={setPicked} />
          {picked !== null && <p className="mt-3" role="status"><b>{picked === q.answer_index ? "That's it." : "Not yet."}</b> {q.why}</p>}
        </div>
      )}
      <p className="mt-4 text-[15px] text-soft">{out.engine === "demo" ? "From the lesson." : "Extra practice from this lesson. It isn't counted in your progress."}</p>
    </div>
  );
}
