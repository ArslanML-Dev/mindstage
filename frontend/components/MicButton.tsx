"use client";
import Icon from "./Icon";
import type { useListen } from "@/lib/listen";

export default function MicButton({ mic, label = "Say it" }: { mic: ReturnType<typeof useListen>; label?: string }) {
  return <button type="button" onClick={() => mic.flip()} aria-pressed={mic.on} aria-label={mic.on ? "Stop listening" : label} title={label} className={`icon-btn !h-[52px] ${mic.on ? "listening" : "text-soft hover:text-ink"}`}><Icon name="mic" /></button>;
}
