"use client";
import { useState } from "react";
import type { Progress } from "@/lib/api";

const LIGHT = {
  shaky: { beam: 0, name: "text-mist", note: "Dark: work on this" },
  building: { beam: 0.45, name: "text-paper", note: "Coming up" },
  solid: { beam: 1, name: "text-paper", note: "Full light" },
} as const;
const FIRST = 12;

/** The student's topics as pools of stage light. The light comes up as its topic sticks, so the stage they see is what they know. */
export default function LightRig({ concepts }: { concepts: Progress["concepts"] }) {
  const [all, setAll] = useState(false);
  const shown = all ? concepts : concepts.slice(0, FIRST);
  return (
    <>
      <ul className="mt-6 grid grid-cols-2 gap-y-4 sm:grid-cols-3">
        {shown.map((c, i) => {
          const l = LIGHT[c.status];
          return (
            <li key={i} className="relative isolate px-1 pb-4 pt-20 text-center">
              <span className="light-pool" style={{ "--i": i, "--beam": l.beam } as React.CSSProperties} aria-hidden />
              <p className={`px-2 leading-snug ${l.name} ${c.status === "solid" ? "font-semibold" : ""}`}>{c.concept}</p>
              <p className={`mt-0.5 px-2 text-sm ${c.status === "shaky" ? "text-warn" : "text-mist"}`}>{c.status === "shaky" && c.lost && !c.missed ? "Dark: you were lost here" : l.note}</p>
            </li>
          );
        })}
      </ul>
      {concepts.length > FIRST && (
        <button onClick={() => setAll(!all)} className="press mt-5 py-2.5 text-sm text-mist underline underline-offset-4 hover:text-paper">
          {all ? "Show fewer topics" : `Show all ${concepts.length} topics`}
        </button>
      )}
    </>
  );
}
