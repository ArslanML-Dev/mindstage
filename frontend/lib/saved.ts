"use client";
import { useEffect, useState } from "react";

const KEY = "mindstage-saved", CHANGED = "mindstage-saved-changed";
const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; } };

/** The 3D models someone kept, newest first. They stay in this browser. */
export function useSaved() {
  const [saved, setSaved] = useState<string[]>([]);
  useEffect(() => { const load = () => setSaved(read()); load(); window.addEventListener(CHANGED, load); return () => window.removeEventListener(CHANGED, load); }, []);
  const flip = (id: string) => {
    const now = read(), next = now.includes(id) ? now.filter((x) => x !== id) : [id, ...now];
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked: nothing to keep it in */ }
    window.dispatchEvent(new Event(CHANGED));
  };
  return { saved, flip };
}

/** English or Hindi for the 3D library, remembered. */
export function useHindi() {
  const [hi, setHi] = useState(false);
  useEffect(() => { try { setHi(localStorage.getItem("mindstage-lang") === "hi"); } catch { /* storage blocked */ } }, []);
  return [hi, (on: boolean) => { setHi(on); try { localStorage.setItem("mindstage-lang", on ? "hi" : "en"); } catch { /* storage blocked */ } }] as const;
}
