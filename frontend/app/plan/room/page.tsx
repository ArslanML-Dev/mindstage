"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import FieldError from "@/components/FieldError";
import { useMaking } from "@/components/GenerateProgress";
import Icon from "@/components/Icon";
import LanguagePicker from "@/components/LanguagePicker";
import MicButton from "@/components/MicButton";
import PlanTabs from "@/components/PlanTabs";
import ProgressButton from "@/components/ProgressButton";
import SceneHead from "@/components/SceneHead";
import { api } from "@/lib/api";
import { useDraft } from "@/lib/draft";
import { inLang, localeOf, useLang, type Lang } from "@/lib/language";
import { useListen } from "@/lib/listen";
import { modelById, modelFor } from "@/lib/models";
import { toast } from "@/lib/toast";

type Room = { classes: number[]; goals: string[]; ready: string[]; steps: { minutes: number; teacher: number; does: string[] }[]; engine: string };
type Kept = Room & { topic: string; minutes: number; lang: Lang };
const KEY = "mindstage-rooms", CLASSES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], MINUTES = [30, 40, 60], TOPICS = ["Water", "Plants around us", "Measuring length", "Our village"];
const same = (a: Kept, b: Kept) => a.topic === b.topic && a.minutes === b.minutes && a.lang === b.lang && a.classes.join() === b.classes.join();
const kept = (): Kept[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((r) => r?.topic && Array.isArray(r.steps) && Array.isArray(r.classes)) : []; } catch { return []; } };
const listed = (c: number[]) => `${c.slice(0, -1).join(", ")} and ${c[c.length - 1]}`;
const levelOf = (c: number) => (c < 6 ? "3-5" : c < 9 ? "6-8" : "9-10");

/** One teacher, two to four classes in the same room: who does what, minute by minute, and where the teacher sits. */
export default function RoomPlan() {
  const [topic, setTopic] = useState(""), [classes, setClasses] = useState([3, 4, 5]), [minutes, setMinutes] = useState(40), [note, setNote] = useState(""), [lang, setLang] = useLang();
  const [room, setRoom] = useState<Kept | null>(null), [all, setAll] = useState<Kept[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const { k } = useMaking(busy), mic = useListen(setTopic), model = modelFor(room?.topic || topic) ?? modelById("earth")!;
  useEffect(() => setAll(kept()), []);
  useDraft("room", { topic: room ? "" : topic, note: room ? "" : note }, (d) => { setTopic(d.topic); setNote(d.note); });
  const flip = (c: number) => setClasses(classes.includes(c) ? classes.filter((x) => x !== c) : [...classes, c].sort((a, b) => a - b));

  async function make(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (topic.trim().length < 3) return setError("Type a topic that every class can work on.");
    if (classes.length < 2) return setError("Pick two to four classes. For a single class, plan a chapter.");
    setBusy(true); setError("");
    try {
      const got = await api<Room>("/api/study/room", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic: topic.trim(), classes, minutes, note, lang }), timeoutMs: 180_000, retries: 2 });
      const one = { ...got, topic: topic.trim(), minutes, lang }, next = [one, ...kept().filter((x) => !same(x, one))].slice(0, 12);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked: it lasts for this visit */ }
      setAll(next); setRoom(one); window.scrollTo({ top: 0 });
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  async function copy() {
    if (!room) return;
    const text = [`${room.topic}: classes ${listed(room.classes)}, ${room.minutes} minutes`, ...room.classes.map((c, i) => `Class ${c}: ${room.goals[i]}`), room.ready.length ? `Put out: ${room.ready.join(", ")}` : "",
      ...room.steps.map((s) => `\n${s.minutes} min, ${s.teacher ? `sit with class ${s.teacher}` : "everyone together"}\n${s.teacher ? s.does.map((d, i) => `- Class ${room.classes[i]}: ${d}`).join("\n") : `- ${s.does[0]}`}`)].filter(Boolean).join("\n");
    try { await navigator.clipboard.writeText(text); toast("Copied. Paste it into a message"); } catch { toast("This browser blocked copying", { bad: true }); }
  }

  if (!room) return (
    <>
      <SceneHead model={model} clarity={busy ? 0.12 + k * 0.7 : 1} teach>
        <PlanTabs />
        <form onSubmit={make} aria-busy={busy}>
          <h1>One teacher, several classes</h1>
          <p className="lead mt-4 max-w-xl">One topic for the whole room, at the depth each class needs. See who works on their own, and who you sit with.</p>
          <div className="ask-row on-night mt-7">
            <span className="flex min-w-0 flex-1"><input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={120} placeholder="Name a topic" aria-label="Topic" aria-invalid={!!error} aria-describedby="room-error" autoComplete="off" /><MicButton mic={{ ...mic, flip: () => mic.flip(localeOf(lang)) }} label="Say the topic" /></span>
            <ProgressButton busy={busy} k={k} step={k > 0.6 ? "Giving every class its turn with you" : "Finding work for each class"}>Plan it</ProgressButton>
          </div>
          <FieldError id="room-error">{error || mic.problem}</FieldError>
          <div className="mt-3 flex flex-wrap gap-2">{TOPICS.map((c) => <button key={c} type="button" className="chip" aria-pressed={topic === c} onClick={() => setTopic(c)}>{c}</button>)}</div>
          <div className="mt-6 flex flex-wrap gap-x-9 gap-y-5">
            <fieldset><legend className="mb-2 text-soft">Classes in the room, up to 4</legend><div className="flex flex-wrap gap-1.5">{CLASSES.map((c) => <button key={c} type="button" className="day disabled:opacity-40" aria-label={`Class ${c}`} aria-pressed={classes.includes(c)} disabled={classes.length >= 4 && !classes.includes(c)} onClick={() => flip(c)}>{c}</button>)}</div></fieldset>
            <fieldset><legend className="mb-2 text-soft">Minutes</legend><div className="flex gap-2">{MINUTES.map((n) => <button key={n} type="button" className="chip" aria-pressed={minutes === n} onClick={() => setMinutes(n)}>{n}</button>)}</div></fieldset>
          </div>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className="field mt-5" placeholder="Anything special? Say, 40 children and one blackboard" aria-label="Anything special about this room" />
          <div className="mt-3"><LanguagePicker value={lang} onChange={setLang} /></div>
        </form>
      </SceneHead>
      {all.length > 0 && !busy && <section className="pt-12"><h2>Plans you made</h2>
        <ul className="mt-5 divide-y divide-line">{all.map((r) => <li key={`${r.topic}${r.classes}${r.minutes}${r.lang}`}><button type="button" onClick={() => { setRoom(r); window.scrollTo({ top: 0 }); }} className="w-full py-4 text-left hover:underline"><b className="block truncate text-lg font-semibold">{r.topic}</b><span className="text-[15px] text-soft">Classes {listed(r.classes)}, {r.minutes} minutes</span></button></li>)}</ul>
        <p className="mt-3 text-[15px] text-soft">Kept in this browser.</p></section>}
    </>
  );

  const said = inLang(room.lang), cols = { "--n": room.classes.length } as React.CSSProperties;
  return (
    <div className="print-plain">
      <SceneHead model={model} teach>
        <button type="button" onClick={() => { setRoom(null); setError(""); }} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 px-2 text-soft hover:text-ink"><Icon name="back" />All plans</button>
        <h1 className="mt-1">{room.topic}</h1>
        <p className="lead mt-4">Classes {listed(room.classes)}, {room.minutes} minutes</p>
        <div className="mt-7 flex flex-wrap gap-2.5">
          <button type="button" onClick={() => window.print()} className="btn"><Icon name="print" />Print it</button>
          <button type="button" onClick={copy} className="btn-2"><Icon name="copy" />Copy as text</button>
          <Link href={`/board?topic=${encodeURIComponent(room.topic)}&level=${levelOf(room.classes[0])}`} className="btn-2"><Icon name="board" />Open the topic as a lesson</Link>
        </div>
      </SceneHead>
      <h1 className="hidden print:block">{room.topic}, classes {listed(room.classes)}</h1>
      {room.engine === "demo" && <p className="mt-6 text-warn">Sample mode: this server has no AI key, so this is only the shape of a plan.</p>}
      <div className="room mt-10" style={cols}>{room.classes.map((c, i) => <div key={c} className="room-cell"><h2 className="!text-[1.35rem]">Class {c}</h2><p className="mt-1 text-soft" {...said}>{room.goals[i]}</p></div>)}</div>
      {room.ready.length > 0 && <p className="mt-6"><b className="font-semibold">Put out before you begin.</b> <span {...said}>{room.ready.join(", ")}</span></p>}
      <ol className="mt-8">{room.steps.map((s, i) => (
        <li key={i} className="border-t border-line py-6 break-inside-avoid">
          <p><b className="font-semibold tabular-nums">{s.minutes} min</b> <span className="text-soft">{s.teacher ? `You sit with class ${s.teacher}` : "Everyone together"}</span></p>
          {s.teacher ? <div className="room mt-3" style={cols}>{s.does.map((d, j) => <div key={j} className={`room-cell ${room.classes[j] === s.teacher ? "with-you" : ""}`}><b className="font-semibold">Class {room.classes[j]}{room.classes[j] === s.teacher ? ", with you" : ""}</b><p {...said}>{d}</p></div>)}</div>
            : <p className="mt-2 max-w-3xl text-[1.1rem]" {...said}>{s.does[0]}</p>}
        </li>))}</ol>
      {room.engine !== "demo" && <p className="mt-4 text-[15px] text-soft">Written by AI. Read it through and change what doesn&apos;t suit your room.</p>}
    </div>
  );
}
