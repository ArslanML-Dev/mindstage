"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Cue = { say: string[]; ask: string; watch_for: string };

/** Private notes for the teacher: what to say about this idea, a question for the room, and the mistake to watch for. */
export default function CueCard({ code, token, scene }: { code: string; token: string; scene: number }) {
  const [cards, setCards] = useState<Record<number, { engine: string; cue: Cue }>>({});
  const [error, setError] = useState("");
  const [open, setOpen] = useState(true);
  const card = cards[scene];

  useEffect(() => {
    if (cards[scene] || !open) return;
    setError("");
    api<{ engine: string; cue: Cue }>(`/api/classrooms/${code}/cue`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-teacher-token": token },
      body: JSON.stringify({ scene }), retries: 1,
    }).then((c) => setCards((all) => ({ ...all, [scene]: c }))).catch((e: Error) => setError(e.message));
  }, [code, token, scene, open, cards]);

  return (
    <section>
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="!text-[1.6rem]">What to say</h2><p className="mt-1 text-soft">Only you see this.</p></div>
        <button onClick={() => setOpen(!open)} className="link min-h-11" aria-expanded={open}>{open ? "Hide" : "Show"}</button>
      </div>
      {open && (card ? (
        <div key={scene} className="rise mt-3">
          <ul className="space-y-2.5 text-[1.1rem] leading-snug">{card.cue.say.map((s, i) => <li key={i}>“{s}”</li>)}</ul>
          <h3 className="mt-6">Ask the class</h3><p className="mt-1">{card.cue.ask}</p>
          <h3 className="mt-5">A mistake to expect</h3><p className="mt-1">{card.cue.watch_for}</p>
        </div>
      ) : error ? <p className="mt-3 text-warn">{error}</p>
        : <div className="mt-4 space-y-3" role="status" aria-label="Writing your notes"><div className="shimmer h-5 w-3/4" /><div className="shimmer h-5 w-1/2" /></div>)}
    </section>
  );
}
