"use client";
import { useRef, useState } from "react";

type Recognition = { lang: string; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error?: string }) => void) | null };

/** Fills a box from speech, in the browser's own recogniser (Chrome, Edge and Safari have one). */
export function useListen(onText: (text: string) => void) {
  const [on, setOn] = useState(false), [problem, setProblem] = useState(""), rec = useRef<Recognition | null>(null);
  function flip(lang = "en-IN") {
    if (on) { rec.current?.stop(); return; }
    const w = window as unknown as Record<string, (new () => Recognition) | undefined>, Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) { setProblem("This browser can't listen. Please type instead."); return; }
    const r = new Ctor();
    r.lang = lang; r.interimResults = true;
    r.onresult = (e) => onText(Array.from(e.results).map((x) => x[0].transcript).join(" "));
    r.onend = () => setOn(false);
    r.onerror = (e) => { setOn(false); if (e.error === "not-allowed") setProblem("The microphone is blocked. Allow it in the browser, or type instead."); };
    rec.current = r; setProblem(""); setOn(true); r.start();
  }
  return { on, problem, flip };
}
