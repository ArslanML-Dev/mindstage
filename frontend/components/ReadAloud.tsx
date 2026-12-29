"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { localeOf, nameOf, type Lang } from "@/lib/language";
import { speak, voiceFor } from "@/lib/speak";
import { toast } from "@/lib/toast";

/** Reads one answer aloud with this device's own voice. */
export default function ReadAloud({ text, lang }: { text: string; lang: Lang }) {
  const [on, setOn] = useState(false), quiet = useRef(() => {});
  useEffect(() => () => quiet.current(), [text]);
  function flip() {
    if (on) { quiet.current(); setOn(false); return; }
    const voice = "speechSynthesis" in window ? voiceFor(lang) : null;
    if (voice === null) { toast(`This device has no ${nameOf(lang)} voice`, { bad: true }); return; }
    setOn(true);
    quiet.current = speak(text.replace(/\s*\[\d+\]/g, ""), { lang: localeOf(lang), voice, onEnd: () => setOn(false) });
  }
  return <button type="button" onClick={flip} aria-pressed={on} className="link mt-1 inline-flex min-h-11 items-center gap-2"><Icon name={on ? "stop" : "sound"} />{on ? "Stop" : "Read it to me"}</button>;
}
