"use client";
import { keepLevel, LEVELS, type Level } from "@/lib/levels";

/** Which class it is for. The choice is remembered, because a teacher mostly teaches the same classes. */
export default function LevelPicker({ value, onChange }: { value: Level; onChange: (level: Level) => void }) {
  const pick = (l: Level) => { const next = l === value ? "" : l; keepLevel(next); onChange(next); };
  return <div className="flex flex-wrap gap-2" role="group" aria-label="Which class">{LEVELS.map(([id, name]) => <button key={id} type="button" className="chip" aria-pressed={value === id} onClick={() => pick(id)}>{name}</button>)}</div>;
}
