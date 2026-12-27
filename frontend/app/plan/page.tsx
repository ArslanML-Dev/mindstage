"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import FieldError from "@/components/FieldError";
import { useMaking } from "@/components/GenerateProgress";
import Icon from "@/components/Icon";
import LevelPicker from "@/components/LevelPicker";
import MicButton from "@/components/MicButton";
import Menu from "@/components/Menu";
import PlanTabs from "@/components/PlanTabs";
import ProgressButton from "@/components/ProgressButton";
import SceneHead from "@/components/SceneHead";
import { api } from "@/lib/api";
import { keptLevel, LEVELS, type Level } from "@/lib/levels";
import { useDraft } from "@/lib/draft";
import { useListen } from "@/lib/listen";
import { modelById, modelFor } from "@/lib/models";
import { dropPlan, isoDay, keepPlan, keptPlans, periodDates, toCalendar, type Period, type Plan } from "@/lib/plan";
import { toast } from "@/lib/toast";

const CHAPTERS = ["Life processes", "Electricity", "Our solar system", "The French Revolution"], COUNTS = [3, 5, 8, 12], MINUTES = [30, 40, 60], WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const day = (d: Date) => d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
const lessonFor = (plan: Plan, p: Period) => `/board?topic=${encodeURIComponent(`${p.title} (${plan.chapter})`.slice(0, 120))}${plan.level ? `&level=${plan.level}` : ""}`;

/** A whole chapter, period by period, with dates. Any period can be swapped, moved, ticked off or opened as a lesson. */
export default function ChapterPlan() {
  const [chapter, setChapter] = useState(""), [level, setLevel] = useState<Level>(""), [periods, setPeriods] = useState(5), [minutes, setMinutes] = useState(40), [note, setNote] = useState(""), [more, setMore] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null), [kept, setKept] = useState<Plan[]>([]), [busy, setBusy] = useState(false), [swapping, setSwapping] = useState(-1), [error, setError] = useState("");
  const { k } = useMaking(busy), mic = useListen(setChapter), model = modelFor(plan?.chapter || chapter) ?? modelById("solar")!;
  useEffect(() => { setLevel(keptLevel()); setKept(keptPlans()); const asked = new URLSearchParams(window.location.search).get("chapter"); if (asked) setChapter(asked.slice(0, 120)); }, []);
  useDraft("plan", { chapter: plan ? "" : chapter, note: plan ? "" : note }, (d) => { setChapter(d.chapter); setNote(d.note); if (d.note) setMore(true); });

  const save = (next: Plan) => { setPlan(next); setKept(keepPlan(next)); };
  const post = (body: object) => api<{ engine: string; periods: Period[] }>("/api/study/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), timeoutMs: 180_000, retries: 2 });
  async function make(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (chapter.trim().length < 3) return setError("Type the name of a chapter.");
    setBusy(true); setError("");
    const ask = { chapter: chapter.trim(), level, periods, minutes, note };
    try {
      const r = await post(ask), from = new Date(); from.setDate(from.getDate() + 1);
      save({ ...ask, id: `${Date.now().toString(36)}`, list: r.periods, start: isoDay(from), time: "09:00", days: [1, 2, 3, 4, 5, 6], sample: r.engine === "demo" });
      window.scrollTo({ top: 0 });
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  async function swap(i: number) {
    if (!plan || swapping >= 0) return;
    setSwapping(i); setError("");
    try {
      const { chapter, level, minutes, note, list } = plan, r = await post({ chapter, level, minutes, note, periods: list.length, swap: i, titles: list.map((p) => p.title) });
      save({ ...plan, list: list.map((p, j) => (j === i ? r.periods[0] : p)) });
      toast(`Period ${i + 1} is taught another way`, { undo: () => save(plan) });
    } catch (err) { setError((err as Error).message); }
    setSwapping(-1);
  }
  function move(i: number, by: number) { if (!plan) return; const list = [...plan.list]; [list[i], list[i + by]] = [list[i + by], list[i]]; save({ ...plan, list }); toast(`Moved ${by < 0 ? "earlier" : "later"}`, { undo: () => save(plan) }); }
  function calendar() {
    if (!plan) return;
    const url = URL.createObjectURL(new Blob([toCalendar(plan)], { type: "text/calendar" })), a = document.createElement("a");
    a.href = url; a.download = `${plan.chapter.replace(/[^\p{L}\p{N}]+/gu, "-")}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast("Calendar file saved. Open it to add the periods");
  }
  async function copy() {
    if (!plan) return;
    const dates = periodDates(plan, plan.list.length);
    try { await navigator.clipboard.writeText([plan.chapter, ...plan.list.map((p, i) => `\n${i + 1}. ${p.title}${dates[i] ? ` (${day(dates[i])})` : ""}\n${p.goal}\n${p.steps.map((s) => `- ${s.minutes} min: ${s.what}`).join("\n")}${p.homework ? `\nHomework: ${p.homework}` : ""}`)].join("\n")); toast("Copied. Paste it into a message"); }
    catch { toast("This browser blocked copying", { bad: true }); }
  }

  if (!plan) return (
    <>
      <SceneHead model={model} clarity={busy ? 0.12 + k * 0.7 : 1} teach>
          <PlanTabs />
          <form onSubmit={make} aria-busy={busy}>
            <h1>Plan a whole chapter</h1>
            <p className="lead mt-4 max-w-xl">Every period with its steps, homework and date. Then open any of them as a lesson.</p>
            <div className="ask-row on-night mt-7">
              <span className="flex min-w-0 flex-1"><input value={chapter} onChange={(e) => setChapter(e.target.value)} maxLength={120} placeholder="Name the chapter" aria-label="Chapter" aria-invalid={!!error} aria-describedby="chapter-error" autoComplete="off" /><MicButton mic={mic} label="Say the chapter" /></span>
              <ProgressButton busy={busy} k={k} step={k > 0.6 ? "Fitting the steps into each period" : "Splitting the chapter into periods"}>Plan it</ProgressButton>
            </div>
            <FieldError id="chapter-error">{error || mic.problem}</FieldError>
            <div className="mt-3 flex flex-wrap gap-2">{CHAPTERS.map((c) => <button key={c} type="button" className="chip" aria-pressed={chapter === c} onClick={() => setChapter(c)}>{c}</button>)}</div>
            <div className="mt-6 flex flex-wrap gap-x-9 gap-y-5">
              <fieldset><legend className="mb-2 text-soft">Periods</legend><div className="flex gap-2">{COUNTS.map((n) => <button key={n} type="button" className="chip" aria-pressed={periods === n} onClick={() => setPeriods(n)}>{n}</button>)}</div></fieldset>
              <fieldset><legend className="mb-2 text-soft">Minutes in each</legend><div className="flex gap-2">{MINUTES.map((n) => <button key={n} type="button" className="chip" aria-pressed={minutes === n} onClick={() => setMinutes(n)}>{n}</button>)}</div></fieldset>
            </div>
            <div className="mt-5"><LevelPicker value={level} onChange={setLevel} /></div>
            {more ? <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} autoFocus className="field mt-5" placeholder="Anything special? Say, no lab, or 60 students" aria-label="Anything special about this class" />
              : <button type="button" onClick={() => setMore(true)} className="mt-3 min-h-11 text-soft underline underline-offset-4 hover:text-ink">Add a wish</button>}
          </form>
      </SceneHead>
      {busy && <PeriodSkeletons count={periods} />}
      {kept.length > 0 && !busy && (
        <section className="pt-12">
          <h2>Plans you made</h2>
          <ul className="mt-5 divide-y divide-line">{kept.map((p) => (
            <li key={p.id} className="flex items-center gap-4 py-2">
              <button type="button" onClick={() => { setPlan(p); setError(""); window.scrollTo({ top: 0 }); }} className="min-w-0 flex-1 py-2 text-left hover:underline"><b className="block truncate text-lg font-semibold">{p.chapter}</b><span className="text-[15px] text-soft">{p.list.filter((x) => x.done).length} of {p.list.length} periods taught</span></button>
              <button type="button" onClick={() => { setKept(dropPlan(p.id)); toast(`Deleted the plan for ${p.chapter}`, { undo: () => setKept(keepPlan(p)) }); }} className="icon-btn text-soft hover:text-bad" aria-label={`Delete the plan for ${p.chapter}`}><Icon name="clear" /></button>
            </li>))}</ul>
          <p className="mt-3 text-[15px] text-soft">Kept in this browser.</p>
        </section>
      )}
    </>
  );

  const dates = periodDates(plan, plan.list.length), taught = plan.list.filter((p) => p.done).length, next = plan.list.findIndex((p) => !p.done);
  return (
    <div className="print-plain">
      <SceneHead model={model} clarity={0.15 + 0.85 * (taught / plan.list.length)} teach>
        <button type="button" onClick={() => { setPlan(null); setError(""); }} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 px-2 text-soft hover:text-ink"><Icon name="back" />All plans</button>
        <h1 className="mt-1">{plan.chapter}</h1>
        <p className="lead mt-4">{[LEVELS.find(([id]) => id === plan.level)?.[1], `${plan.list.length} periods of ${plan.minutes} minutes`, dates.length ? `${day(dates[0])} to ${day(dates[dates.length - 1])}` : ""].filter(Boolean).join(", ")}</p>
        <p className="mt-2 text-soft">{taught ? `${taught} taught. The picture gets sharper as you tick them off.` : "Tick each period when it is taught, and the picture comes together."}</p>
        <div className="mt-7 flex flex-wrap gap-2.5">
          {next >= 0 && <Link href={lessonFor(plan, plan.list[next])} className="btn"><Icon name="board" />Open period {next + 1} as a lesson</Link>}
          <Menu label="Keep or share" icon="share" items={[{ name: "Add to my calendar", icon: "plan", run: calendar }, { name: "Print it", icon: "print", run: () => window.print() }, { name: "Copy as text", icon: "copy", run: copy }]} />
        </div>
      </SceneHead>
      <h1 className="hidden print:block">{plan.chapter}</h1>
      {plan.sample && <p className="mt-6 text-warn">Sample mode: this server has no AI key, so this is only the shape of a plan.</p>}
      <div className="mt-9 flex flex-wrap items-end gap-x-8 gap-y-4 print:hidden">
        <label className="block"><span className="mb-1.5 block text-soft">First period</span><input type="date" value={plan.start} onChange={(e) => e.target.value && save({ ...plan, start: e.target.value })} className="field !min-h-11 !w-auto !py-1.5" /></label>
        <label className="block"><span className="mb-1.5 block text-soft">At</span><input type="time" value={plan.time} onChange={(e) => e.target.value && save({ ...plan, time: e.target.value })} className="field !min-h-11 !w-auto !py-1.5" /></label>
        <fieldset><legend className="mb-1.5 text-soft">This class meets on</legend><div className="flex flex-wrap gap-1.5">{[1, 2, 3, 4, 5, 6, 0].map((d) => <button key={d} type="button" className="day" aria-pressed={plan.days.includes(d)} onClick={() => { const days = plan.days.includes(d) ? plan.days.filter((x) => x !== d) : [...plan.days, d]; if (days.length) save({ ...plan, days }); }}>{WEEK[d]}</button>)}</div></fieldset>
      </div>
      {error && <p className="mt-5 text-bad" role="alert">{error}</p>}
      <ol className="mt-8">
        {plan.list.map((p, i) => (
          <li key={`${i}${p.title}`} aria-busy={swapping === i} className={`grid gap-x-10 gap-y-3 border-t border-line py-7 break-inside-avoid md:grid-cols-[150px_minmax(0,1fr)]`}>
            <div className="flex items-start justify-between gap-3 md:block">
              <p><b className="block text-[1.35rem] font-semibold leading-tight">{dates[i] ? day(dates[i]) : `Period ${i + 1}`}</b><span className="text-soft">Period {i + 1}</span></p>
              <button type="button" onClick={() => save({ ...plan, list: plan.list.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) })} aria-pressed={!!p.done} className={`btn-2 btn-small md:mt-3 print:hidden ${p.done ? "!border-good !bg-transparent text-good" : ""}`}>{p.done ? <><Icon name="yes" />Taught</> : "Mark taught"}</button>
            </div>
            {swapping === i ? <PeriodSkeleton /> : <div className={`handoff min-w-0 ${p.done ? "opacity-60" : ""}`}>
              <h2 className="!text-[clamp(1.35rem,2vw,1.7rem)]">{p.title}</h2>
              <p className="mt-1.5 text-soft">{p.goal}</p>
              <div className="spend pigments mt-4" aria-hidden>{p.steps.map((s, j) => <i key={j} style={{ "--m": s.minutes } as React.CSSProperties} />)}</div>
              <ol className="pigments mt-3 space-y-2">{p.steps.map((s, j) => <li key={j} className="grid grid-cols-[12px_58px_minmax(0,1fr)] items-baseline gap-2.5"><i className="h-3 w-3 rounded-[4px] bg-[var(--c)]" aria-hidden /><b className="font-semibold tabular-nums">{s.minutes} min</b><span>{s.what}</span></li>)}</ol>
              {p.homework && <p className="mt-3"><b className="font-semibold">Homework.</b> {p.homework}</p>}
              <div className="mt-4 flex flex-wrap items-center gap-1.5 print:hidden">
                <Link href={lessonFor(plan, p)} className="btn-2 btn-small mr-1.5"><Icon name="board" />Make this lesson</Link>
                <button type="button" onClick={() => swap(i)} disabled={swapping >= 0} className="tool"><Icon name="again" />Teach it another way</button>
                <button type="button" onClick={() => move(i, -1)} disabled={!i} className="icon-btn text-soft" aria-label={`Move period ${i + 1} earlier`}><Icon name="up" /></button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === plan.list.length - 1} className="icon-btn text-soft" aria-label={`Move period ${i + 1} later`}><Icon name="down" /></button>
              </div>
            </div>}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The grey shape of a period, where the real one will stand. */
function PeriodSkeleton() {
  return <div role="status" aria-label="Writing this period"><div className="shimmer h-7 w-3/5" /><div className="shimmer mt-3 h-4 w-4/5" /><div className="shimmer mt-5 h-3" /><div className="mt-4 space-y-3">{[72, 84, 66].map((w) => <div key={w} className="shimmer h-4" style={{ width: `${w}%` }} />)}</div></div>;
}
function PeriodSkeletons({ count }: { count: number }) {
  return <div className="mt-9" aria-hidden>{Array.from({ length: Math.min(count, 4) }, (_, i) => <div key={i} className="grid gap-x-10 gap-y-3 border-t border-line py-7 md:grid-cols-[150px_minmax(0,1fr)]"><div className="shimmer h-7 w-28" /><PeriodSkeleton /></div>)}</div>;
}
