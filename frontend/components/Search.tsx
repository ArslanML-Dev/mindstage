"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import Icon, { type IconName } from "./Icon";
import MicButton from "./MicButton";
import { savedClasses } from "@/lib/classes";
import { showTour } from "./Tour";
import { useListen } from "@/lib/listen";
import { MODELS } from "@/lib/models";

type Kind = "Models" | "Pages" | "Classes";
type Hit = { href: string; run?: () => void; kind?: Kind; name: string; text: string; icon: IconName; picture?: string; words: string };
const PAGES: Hit[] = [
  { href: "/board", name: "Teach on the board", text: "A lesson from a topic or your notes", icon: "board", words: "present lesson make teach notes pdf classroom" },
  { href: "/plan", name: "Plan a chapter", text: "Every period, with dates", icon: "plan", words: "planner periods timetable calendar syllabus homework" },
  { href: "/plan/room", name: "Several classes in one room", text: "One teacher, one plan for all of them", icon: "many", words: "multigrade multi grade single teacher school combined classes" },
  { href: "/reading", name: "Check reading and numbers", text: "Two minutes a child, then groups", icon: "notes", words: "foundational literacy numeracy fln nipun aser level primary letters words story maths" },
  { href: "/teach", name: "Start a live class", text: "Students follow on their phones", icon: "join", words: "code online class students quiz whiteboard" },
  { href: "/teach/overview", name: "Class report", text: "What to teach again, and who needs help", icon: "bars", words: "report weak topics students marks" },
  { href: "/stuck", name: "I'm stuck", text: "Hints first, then the answer", icon: "help", words: "help doubt homework question solve photo hint basics language" },
  { href: "/join", name: "Join a class", text: "With the code from the teacher", icon: "join", words: "code student enter" },
  { href: "/me", name: "My progress", text: "Today's questions, and what is shaky", icon: "again", words: "revise revision practice weak streak" },
  { href: "/explore", name: "Explore in 3D", text: `${MODELS.length} models to turn and open`, icon: "cube", words: "models library 3d science" },
  { href: "/account", name: "My account", text: "Classes on every device", icon: "many", words: "sign in login password delete" },
];

const KINDS: Kind[] = ["Models", "Pages", "Classes"];
const flipTheme = () => document.querySelector<HTMLButtonElement>('.switch[aria-label="Dark mode"]')?.click();
/** Things to do rather than places to go. */
const COMMANDS: Hit[] = [
  { href: "#theme", run: flipTheme, name: "Switch light and dark", text: "How the whole site looks", icon: "moon", words: " dark mode light theme night colour" },
  { href: "#tour", run: showTour, name: "Show me around", text: "Four steps, for teachers or students", icon: "point", words: " tour help guide start new how onboarding" },
];

/** Letters in order at the start of a word score best; every word typed must be somewhere. */
function score(hit: Hit, asked: string[]) {
  let sum = 0;
  for (const w of asked) {
    const name = hit.name.toLowerCase(), all = `${name} ${hit.words} ${hit.text.toLowerCase()}`;
    if (name.startsWith(w)) sum += 6; else if (name.includes(` ${w}`)) sum += 4; else if (all.includes(` ${w}`)) sum += 2; else if (w.length > 2 && all.includes(w)) sum += 1; else return 0;
  }
  return sum;
}

/** Finds a model, a part of one, a page or a class. Whatever isn't here can be made into a lesson. Opens with Ctrl+K or "/". */
export default function Search() {
  const router = useRouter(), box = useRef<HTMLDialogElement>(null), list = useRef<HTMLUListElement>(null);
  const [text, setText] = useState(""), [at, setAt] = useState(0), [mine, setMine] = useState<Hit[]>([]), [kind, setKind] = useState<Kind | "">("");
  const mic = useListen((t) => { setText(t); setAt(0); });

  const hits = useMemo(() => {
    const models: Hit[] = MODELS.map((m) => ({ href: `/explore/${m.id}`, name: m.name[0], text: m.line[0], icon: "cube", kind: "Models", picture: m.id, words: ` ${m.name[1]} ${m.topic} ${m.subject} ${m.words.source.replace(/[\\|b]+/g, " ")}`.toLowerCase() }));
    const parts: Hit[] = MODELS.flatMap((m) => m.parts.map((p, i) => ({ href: `/explore/${m.id}?part=${i + 1}`, name: p.name[0], text: `In the ${m.name[0].toLowerCase().replace("dna", "DNA")} model`, icon: "cube" as const, kind: "Models" as const, picture: m.id, words: ` ${p.name[1]}` })));
    const asked = text.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const pages = PAGES.map((p) => ({ ...p, kind: "Pages" as const })), only = (h: Hit) => !kind || h.kind === kind;
    if (!asked.length) return kind ? [...mine, ...pages, ...models].filter(only).slice(0, 30) : [...mine.slice(0, 2), ...PAGES.slice(0, 5), ...models.slice(0, 2), COMMANDS[1]];
    const found = [...mine, ...models, ...pages, ...COMMANDS, ...parts].filter(only).map((h) => ({ h, s: score(h, asked) })).filter((x) => x.s).sort((a, b) => b.s - a.s).slice(0, kind ? 30 : 7).map((x) => x.h);
    const topic = encodeURIComponent(text.trim().slice(0, 120));
    return [...found, ...(text.trim().length > 2 && !kind ? [
      { href: `/board?topic=${topic}`, name: `Make a lesson on "${text.trim()}"`, text: "Ready for the board in about a minute", icon: "board" as const, words: "" },
      { href: `/stuck?q=${topic}`, name: `Get help with "${text.trim()}"`, text: "Hints first, then the answer", icon: "help" as const, words: "" }] : [])];
  }, [text, mine, kind]);

  function open(unroll = false) {
    setText(""); setAt(0); setKind("");
    setMine(savedClasses().slice(0, 30).map((c) => ({ href: `/board/${c.code}`, name: c.title, text: `Your class ${c.code}`, icon: "notes", kind: "Classes", words: ` ${c.code.toLowerCase()}` })));
    if (box.current) { if (unroll) box.current.dataset.unroll = ""; else delete box.current.dataset.unroll; box.current.showModal(); }
  }
  function go(hit?: Hit) { if (!hit) return; box.current?.close(); if (hit.run) hit.run(); else router.push(hit.href); }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const palette = e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey; // works while typing too
      const slash = e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !el.isContentEditable && !["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
      if (!palette && !slash) return;
      if (palette && box.current?.open) { e.preventDefault(); box.current.close(); return; }
      if (document.querySelector("dialog[open]")) return;
      e.preventDefault(); open();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  function keys(e: React.KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && hits.length) { e.preventDefault(); const next = (at + step + hits.length) % hits.length; setAt(next); list.current?.children[next]?.scrollIntoView({ block: "nearest" }); }
    if (e.key === "Enter") { e.preventDefault(); go(hits[at]); }
  }
  return (
    <>
      <button type="button" onClick={() => open(true)} className="search-bar" aria-label="Search" aria-keyshortcuts="Control+K Meta+K /" title="Search (Ctrl+K)"><Icon name="search" /><span className="truncate">Search<span className="max-lg:hidden"> a topic, a 3D model or a page</span></span><kbd className="max-lg:hidden">Ctrl K</kbd></button>
      <dialog ref={box} className="search" aria-label="Search" onClick={(e) => { if (e.target === box.current) box.current.close(); }}>
        <div className="search-box">
          <div className="flex items-center gap-2 border-b border-line pl-5 pr-2">
            <Icon name="search" className="text-soft" />
            <input value={text} onChange={(e) => { setText(e.target.value); setAt(0); }} onKeyDown={keys} autoFocus placeholder="A topic, a part, a page or a class" aria-label="Search" role="combobox" aria-expanded aria-controls="hits" aria-activedescendant={hits[at] && `hit-${at}`} maxLength={120} autoComplete="off"
              className="min-h-16 min-w-0 flex-1 bg-transparent px-2 text-[1.15rem] outline-0 placeholder:text-soft" />
            <MicButton mic={mic} label="Say it" />
            <button type="button" onClick={() => box.current?.close()} className="icon-btn text-soft" aria-label="Close"><Icon name="close" /></button>
          </div>
          {mic.problem && <p className="px-5 pt-3 text-bad" role="alert">{mic.problem}</p>}
          <div className="flex flex-wrap gap-2 px-4 pt-3" role="group" aria-label="Show only">
            {KINDS.filter((k) => k !== "Classes" || mine.length).map((k) => <button key={k} type="button" className="chip !min-h-9 !py-1 text-[15px]" aria-pressed={kind === k} onClick={() => { setKind(kind === k ? "" : k); setAt(0); }}>{k}</button>)}
          </div>
          {!hits.length && <p className="px-5 py-6 text-soft">Nothing in {kind.toLowerCase()} for &quot;{text.trim()}&quot;. <button type="button" className="link" onClick={() => setKind("")}>Search everything</button></p>}
          <ul ref={list} id="hits" role="listbox" aria-label="Results" className="max-h-[min(60svh,520px)] overflow-y-auto p-2">
            {hits.map((h, i) => (
              <li key={h.href + h.name} id={`hit-${i}`} role="option" aria-selected={i === at} onPointerMove={() => setAt(i)} onClick={() => go(h)} className="flex min-h-14 cursor-pointer items-center gap-3.5 rounded-xl px-3 py-2 aria-selected:bg-raise">
                {/* eslint-disable-next-line @next/next/no-img-element -- a small ready-made picture */}
                {h.picture ? <img src={`/models/${h.picture}.webp`} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-lg object-cover" /> : <span className="grid h-11 w-11 shrink-0 place-items-center text-main"><Icon name={h.icon} /></span>}
                <span className="min-w-0"><b className="block truncate font-semibold">{h.name}</b><span className="block truncate text-[15px] text-soft">{h.text}</span></span>
              </li>
            ))}
          </ul>
        </div>
      </dialog>
    </>
  );
}
