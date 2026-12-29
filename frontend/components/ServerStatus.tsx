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

  // Nothing to say while everything works.
  const text = { checking: "", gemini: "", waking: "Connecting. You can start already", demo: "Sample mode, no AI key", down: "Can't reach the server" }[state];
  return (
    <p className={text ? `mr-1 flex items-center gap-2 text-sm leading-tight text-soft max-sm:pointer-events-none max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-20 max-sm:mr-0 max-sm:justify-center max-sm:bg-[#14211e] max-sm:py-2 max-sm:pb-[calc(8px+env(safe-area-inset-bottom))] max-sm:text-[#eff3ee] ${state === "demo" ? "max-sm:hidden" : ""}` : "sr-only"} role="status" aria-live="polite">
      {text && <><span className={`h-2.5 w-2.5 shrink-0 rounded-full ${state === "down" ? "bg-bad" : "bg-[var(--g-haldi)]"}`} aria-hidden />{text}</>}
    </p>
  );
}
