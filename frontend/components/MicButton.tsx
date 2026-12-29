"use client";
import Icon from "./Icon";
import Spinner from "./Spinner";
import type { useListen } from "@/lib/listen";

export default function MicButton({ mic, label = "Say it" }: { mic: ReturnType<typeof useListen>; label?: string }) {
  return <button type="button" onClick={() => mic.flip()} aria-pressed={mic.on} aria-busy={mic.writing} aria-label={mic.on ? "Stop listening" : mic.writing ? "Writing it down" : label} title={label} className={`icon-btn !h-[52px] ${mic.on ? "listening" : "text-soft hover:text-ink"}`}>{mic.writing ? <Spinner /> : <Icon name="mic" />}</button>;
}
