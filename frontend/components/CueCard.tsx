"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Cue = { say: string[]; ask: string; watch_for: string };

/** The prompter's card: talking points for this scene, a question for the room, and the mistake to watch for. */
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
    <aside className="rounded-2xl border border-spot/30 bg-[linear-gradient(160deg,rgb(242_181_68/0.08),transparent_60%)] p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow">Prompter · only you see this</p>
        <button onClick={() => setOpen(!open)} className="text-xs text-mist hover:text-paper" aria-expanded={open}>
          {open ? "Hide" : "Show"}
        </button>
      </div>
      {open && (
        card ? (
          <div key={scene} className="fade-up mt-3 grid gap-4 text-sm md:grid-cols-3">
            <div>
              <p className="font-display text-base italic text-spot">Say</p>
              <ul className="mt-1 space-y-1.5">{card.cue.say.map((s, i) => <li key={i} className="leading-snug">“{s}”</li>)}</ul>
            </div>
            <div>
              <p className="font-display text-base italic text-spot">Ask the room</p>
              <p className="mt-1 leading-snug">{card.cue.ask}</p>
            </div>
            <div>
              <p className="font-display text-base italic text-spot">Watch for</p>
              <p className="mt-1 leading-snug text-mist">{card.cue.watch_for}</p>
            </div>
            {card.engine === "demo" && <p className="font-mono text-[10px] text-mist md:col-span-3">DEMO MODE · BUILT FROM THE SCENE, NOT BY GEMINI</p>}
          </div>
        ) : error ? <p className="mt-3 text-sm text-warn">{error}</p>
          : <div className="mt-3 space-y-2"><div className="shimmer h-3 w-3/4" /><div className="shimmer h-3 w-1/2" /></div>
      )}
    </aside>
  );
}
