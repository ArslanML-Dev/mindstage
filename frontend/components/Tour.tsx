"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Icon, { type IconName } from "./Icon";

type Stop = { icon: IconName; title: string; text: string; href: string; go: string };
const STOPS: Record<"teacher" | "student", Stop[]> = {
  teacher: [
    { icon: "board", title: "Name a topic", text: "You get a lesson for the classroom board in under a minute, from a topic or from your own notes.", href: "/board", go: "Make a lesson" },
    { icon: "pen", title: "Draw on it", text: "Press D on the board to draw over any picture, and E to have the whole class draw.", href: "/board", go: "Make a lesson" },
    { icon: "join", title: "Let students follow", text: "They scan a code and answer on their phones. You see at once who is lost. The board works without phones too.", href: "/teach", go: "Start a live class" },
    { icon: "bars", title: "See what to teach again", text: "The class report shows the weak topics and who needs help.", href: "/teach/overview", go: "Open the report" },
  ],
  student: [
    { icon: "join", title: "Join with the code", text: "Your teacher shows it on the board. Answer, ask, and tap \"I'm lost\" when you are.", href: "/join", go: "Join a class" },
    { icon: "help", title: "Stuck on homework?", text: "Type the question or take a photo. You get one hint at a time, and the answer when you want it.", href: "/stuck", go: "Get a hint" },
    { icon: "again", title: "Come back to what you missed", text: "The questions you got wrong return on the right day, a few each time.", href: "/me", go: "See my progress" },
    { icon: "cube", title: "Pick things up", text: "Hearts, atoms and planets in 3D. Turn them, open them, and test yourself.", href: "/explore", go: "Explore in 3D" },
  ],
};
export const showTour = () => window.dispatchEvent(new Event("mindstage-tour"));

/** A walk through the app in four steps, for a teacher or a student. It opens only when asked for, from the home page or the search box. */
export default function Tour() {
  const box = useRef<HTMLDialogElement>(null), [who, setWho] = useState<"teacher" | "student">("teacher"), [at, setAt] = useState(0);
  useEffect(() => {
    const open = () => { setAt(0); box.current?.showModal(); };
    window.addEventListener("mindstage-tour", open);
    return () => window.removeEventListener("mindstage-tour", open);
  }, []);
  const stops = STOPS[who], stop = stops[at], last = at === stops.length - 1, close = () => box.current?.close();
  function keys(e: React.KeyboardEvent) {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (by) { e.preventDefault(); setAt((n) => Math.max(0, Math.min(stops.length - 1, n + by))); }
  }
  return (
    <dialog ref={box} className="search" aria-label="Show me around" onKeyDown={keys} onClick={(e) => { if (e.target === box.current) close(); }}>
      <div className="search-box !max-w-[520px] p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex gap-2" role="group" aria-label="Who are you?">
            {(["teacher", "student"] as const).map((w) => <button key={w} type="button" className="chip" aria-pressed={who === w} onClick={() => { setWho(w); setAt(0); }}>{w === "teacher" ? "I teach" : "I study"}</button>)}
          </div>
          <button type="button" onClick={close} className="icon-btn text-soft" aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="min-h-56 pt-7" aria-live="polite">
          <Icon name={stop.icon} className="!h-10 !w-10 text-main" />
          <h2 className="mt-4">{stop.title}</h2>
          <p className="mt-2 text-soft">{stop.text}</p>
          <Link href={stop.href} onClick={close} className="link mt-3 inline-flex min-h-11 items-center">{stop.go}</Link>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-[15px] tabular-nums text-soft">{at + 1} of {stops.length}</span>
          <div className="flex gap-2">
            {at > 0 && <button type="button" className="btn-2" onClick={() => setAt(at - 1)}>Back</button>}
            <button type="button" className="btn" onClick={() => (last ? close() : setAt(at + 1))}>{last ? "Done" : "Next"}</button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
