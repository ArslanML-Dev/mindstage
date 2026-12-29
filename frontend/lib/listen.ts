"use client";
import { useEffect, useRef, useState } from "react";
import { keptLang, localeOf } from "./language";
import { canRecord, record, writeDown } from "./record";

type Recognition = { lang: string; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error?: string }) => void) | null };
let ownFails = false; // Brave has a recogniser that never answers

/**
 * Fills a box from speech, in the language the person reads in. The browser's own recogniser is used where there is one,
 * because words show while they are spoken. Elsewhere a short recording goes to the server. `onDone` gets the sentence at the end.
 */
export function useListen(onText: (text: string) => void, onDone?: (text: string) => void) {
  const [on, setOn] = useState(false), [writing, setWriting] = useState(false), [problem, setProblem] = useState("");
  const stop = useRef<(() => void) | null>(null), alive = useRef(true), latest = useRef({ onText, onDone });
  latest.current = { onText, onDone };
  useEffect(() => { alive.current = true; return () => { alive.current = false; stop.current?.(); }; }, []);

  async function byRecording(lang: string) {
    try {
      const sound = await record((s) => { stop.current = s; if (!alive.current) s(); });
      if (!alive.current) return;
      setOn(false);
      setWriting(true);
      const text = sound ? await writeDown(sound, lang.slice(0, 2)) : "";
      if (!alive.current) return;
      if (text) { latest.current.onText(text); latest.current.onDone?.(text); } else setProblem("I didn't hear anything. Try again, or type instead.");
    } catch (e) {
      if (alive.current) setProblem((e as Error).name === "NotAllowedError" ? "The microphone is blocked. Allow it in the browser, or type instead." : (e as Error).message || "That didn't work. Please type instead.");
    } finally {
      if (alive.current) { setOn(false); setWriting(false); }
    }
  }

  function flip(lang = localeOf(keptLang())) {
    if (writing) return;
    if (on) { stop.current?.(); return; }
    const w = window as unknown as Record<string, (new () => Recognition) | undefined>, Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    setProblem("");
    if (!Ctor || ownFails) {
      if (!canRecord()) { setProblem("This browser can't listen. Please type instead."); return; }
      setOn(true);
      void byRecording(lang);
      return;
    }
    const r = new Ctor();
    let heard = "", moved = false;
    r.lang = lang; r.interimResults = true;
    r.onresult = (e) => { heard = Array.from(e.results).map((x) => x[0].transcript).join(" "); latest.current.onText(heard); };
    r.onend = () => { if (moved || !alive.current) return; setOn(false); if (heard.trim()) latest.current.onDone?.(heard.trim()); };
    r.onerror = (e) => {
      if (canRecord() && ["network", "service-not-allowed", "language-not-supported"].includes(e.error ?? "")) { ownFails = moved = true; void byRecording(lang); return; }
      if (e.error === "not-allowed") setProblem("The microphone is blocked. Allow it in the browser, or type instead.");
    };
    stop.current = () => r.stop();
    setOn(true);
    r.start();
  }
  return { on, writing, problem, flip };
}
