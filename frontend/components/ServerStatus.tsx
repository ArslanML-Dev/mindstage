"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

/**
 * Pings the API as soon as any page opens. This wakes the free Render server early (so the first real
 * request is fast) and tells the user honestly when it is still waking up, instead of looking broken.
 */
export default function ServerStatus() {
  const [state, setState] = useState<"checking" | "waking" | "gemini" | "demo" | "down">("checking");

  useEffect(() => {
    let done = false;
    const slow = setTimeout(() => !done && setState("waking"), 2500);
    api<{ ai: string }>("/api/health", { retries: 6, timeoutMs: 60_000, guest: true })
      .then((h) => setState(h.ai === "gemini" ? "gemini" : "demo"))
      .catch(() => setState("down"))
      .finally(() => { done = true; clearTimeout(slow); });
    return () => { done = true; clearTimeout(slow); };
  }, []);

  const view = {
    checking: ["bg-mist/60", "Connecting"],
    waking: ["bg-warn", "Server waking up (free tier, ~30 s)"],
    gemini: ["bg-good", "AI online · Gemini"],
    demo: ["bg-warn", "Demo mode · no AI key"],
    down: ["bg-red-400", "Server unreachable"],
  }[state];

  return (
    <span className="hidden items-center gap-2 rounded-full border border-line px-3 py-1 text-xs text-mist sm:inline-flex"
      role="status" aria-live="polite">
      <span className={`h-2 w-2 rounded-full ${view[0]} ${state === "gemini" ? "live-dot text-good" : ""}`} />
      {view[1]}
    </span>
  );
}
