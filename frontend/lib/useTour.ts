"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { say, type Model } from "./models";
import { speak } from "./speak";

/** A spoken walk round a model: each part comes forward while a voice says what it does. Without a voice it still walks, at reading speed. */
export function useTour(model: Model, hi: boolean, show: (part: number) => void) {
  const [on, setOn] = useState(false), quiet = useRef(() => {}), run = useRef(0), shown = useRef(show);
  shown.current = show;
  const stop = useCallback(() => { run.current++; quiet.current(); setOn(false); }, []);
  const start = () => {
    const mine = ++run.current, lines = [`${say(model.name, hi)}. ${say(model.line, hi)}`, ...model.parts.map((p) => `${say(p.name, hi)}. ${say(p.fact, hi)}`)];
    const lang = hi ? "hi" : "en", voices = "speechSynthesis" in window ? window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang)) : [];
    const voice = voices.find((v) => v.lang.toLowerCase().replace("_", "-") === `${lang}-in`) ?? voices[0];
    setOn(true);
    const step = (i: number) => {
      if (mine !== run.current) return;
      if (i >= lines.length) { shown.current(-1); setOn(false); return; }
      shown.current(i - 1);
      let went = false;
      const next = () => { if (went) return; went = true; clearTimeout(guard); setTimeout(() => step(i + 1), 350); };
      const guard = setTimeout(next, voice ? 26_000 : 1800 + lines[i].length * 55); // a voice that hangs must not stop the tour
      const hush = voice ? speak(lines[i], { lang: voice.lang, voice, rate: 0.95, onEnd: next }) : () => {};
      quiet.current = () => { clearTimeout(guard); hush(); };
    };
    step(0);
  };
  useEffect(() => stop, [stop, model.id]);
  return { on, start, stop };
}
