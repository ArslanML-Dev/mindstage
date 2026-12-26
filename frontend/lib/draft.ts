import { useEffect, useRef } from "react";
import { toast } from "./toast";

/**
 * Keeps what someone is typing until it has been sent, so a reload or a closed laptop loses nothing. It lasts as long as the tab:
 * school computers are shared, so nothing typed is left behind for the next person.
 */
const at = (name: string) => `mindstage-draft-${name}`;
export const dropDraft = (name: string) => { try { sessionStorage.removeItem(at(name)); } catch { /* storage is off */ } };

export function useDraft<T extends Record<string, string>>(name: string, values: T, restore: (kept: T) => void) {
  const ready = useRef(false), text = JSON.stringify(values), back = useRef(restore);
  useEffect(() => {
    // A link such as /board?topic=... says what to type, and wins.
    if (!window.location.search) try {
      const kept = JSON.parse(sessionStorage.getItem(at(name)) ?? "null") as T | null;
      if (kept && Object.values(kept).some((v) => v.trim())) { back.current(kept); if (Object.values(kept).join("").length > 40) toast("Your unfinished text is back"); }
    } catch { /* storage is off */ }
  }, [name]);
  useEffect(() => {
    if (!ready.current) { ready.current = true; return; } // the empty first render must not wipe the draft
    const id = setTimeout(() => { try { if (Object.values(JSON.parse(text) as T).some((v) => v.trim())) sessionStorage.setItem(at(name), text); else sessionStorage.removeItem(at(name)); } catch { /* full or off */ } }, 400);
    return () => clearTimeout(id);
  }, [name, text]);
}
