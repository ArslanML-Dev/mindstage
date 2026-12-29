"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import Icon from "@/components/Icon";
import Sheet from "@/components/Sheet";
import { useAccount } from "@/lib/account";
import { api, ApiError, type MarkRow, type Marks, type StudentWork } from "@/lib/api";
import { classKey } from "@/lib/classes";
import { saveMarksFile } from "@/lib/marksFile";
import { toast } from "@/lib/toast";

type NewMark = { ref: string; mark: number | null; note: string };
const RESULT = { right: ["Right first time", "text-good"], fixed: ["Fixed later", "text-good"], wrong: ["Not right yet", "text-warn"], none: ["Not answered", "text-soft"] } as const;
const times = (n: number) => (n === 1 ? "once" : `${n} times`);

/** What each student did in one lesson, a mark suggested by one rule for everyone, and the teacher's own mark. */
export default function MarksPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const account = useAccount();
  const [data, setData] = useState<Marks | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback((lesson?: string | number | null) => {
    setError(null);
    api<Marks>(`/api/classrooms/${code}/marks${lesson ? `?lesson_id=${lesson}` : ""}`, { headers: { "x-teacher-token": classKey(code) ?? "" }, retries: 4 })
      .then(setData).catch((e: Error) => setError(e));
  }, [code]);
  useEffect(() => {
    if (account !== undefined) load(new URLSearchParams(window.location.search).get("lesson"));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one person, not one object
  }, [load, account?.email, account === undefined]);

  /** Saves, and offers the marks as they were before. */
  async function save(marks: NewMark[], done: string, undo = true): Promise<boolean> {
    if (!data) return false;
    const before = marks.map(({ ref }) => { const s = data.students.find((x) => x.ref === ref)!; return { ref, mark: s.mark, note: s.note }; });
    setBusy(true);
    try {
      setData(await api<Marks>(`/api/classrooms/${code}/marks`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-teacher-token": classKey(code) ?? "" },
        body: JSON.stringify({ lesson_id: data.lesson_id, marks }),
      }));
      toast(done, undo ? { undo: () => void save(before, "Put back as it was", false) } : {});
      return true;
    } catch (e) {
      toast((e as Error).message, { bad: true });
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    const closed = error instanceof ApiError && error.status === 403;
    return (
      <div className="mx-auto max-w-xl py-14">
        <h1 className="!text-[clamp(1.9rem,3.6vw,3rem)]">{closed ? "Only this class's teacher can open its marks" : "The marks didn't open"}</h1>
        <p className="lead mt-4" role="alert">{closed ? "If it's yours, sign in, or open it on the device you made it on." : error.message}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {closed && !account ? <Link href={`/signin?next=/teach/${code}/marks`} className="btn">Sign in</Link> : <button onClick={() => load()} className="btn">Try again</button>}
          <Link href={`/teach/${code}`} className="btn-2">Back to the class</Link>
        </div>
      </div>
    );
  }
  if (!data) return <div className="space-y-4 py-6" role="status" aria-label="Opening the marks"><div className="shimmer h-24" /><div className="shimmer h-72" /></div>;

  const { students, out_of: outOf } = data;
  const ready = students.filter((s) => s.mark === null && s.suggested !== null);
  const names = students.map((s) => s.name.toLowerCase());
  const marked = students.filter((s) => s.mark !== null).length;
  return (
    <div className="pb-8 pt-2">
      <Link href={`/teach/${code}`} className="link inline-flex min-h-11 items-center gap-1.5"><Icon name="back" />{data.title}</Link>
      <h1 className="mt-2">Marks for {data.topic}</h1>
      <p className="lead mt-4 max-w-[38em]">See what each student did, then give the mark yourself. A student sees their mark once you save it, and nobody else in the class does.</p>
      {data.lessons.length > 1 && (
        <label className="mt-6 block max-w-md"><span className="mb-1.5 block font-semibold">Lesson</span>
          <select value={data.lesson_id} onChange={(e) => load(e.target.value)} className="field">
            {data.lessons.map((l) => <option key={l.id} value={l.id}>{l.topic}, {new Date(l.taught_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</option>)}
          </select>
        </label>
      )}

      {!students.length ? (
        <p className="mt-12 border-t border-line pt-8">Nobody has answered anything in this lesson yet. Students appear here with their first answer, question or drawing.</p>
      ) : (
        <>
          <section className="mt-10 max-w-[44em] rounded-[20px] bg-raise p-5 sm:p-6">
            <h2 className="!text-xl">How a mark is suggested</h2>
            <p className="mt-2">An answer right the first time counts 1. One fixed at least 12 hours later counts a half. The total is taken out of the questions they answered, and turned into a mark out of {outOf}, to the nearest half.</p>
            <p className="mt-2 text-soft">It&apos;s the same rule for everyone, not an AI&apos;s opinion. Saying “I&apos;m lost”, asking questions and drawing never change it. Someone who answered fewer than half gets no suggestion, because they may have been away.</p>
          </section>

          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <p className="tabular-nums"><b>{marked} of {students.length}</b> marked</p>
            {ready.length > 0 && <button disabled={busy} onClick={() => save(ready.map((s) => ({ ref: s.ref, mark: s.suggested, note: s.note })), `${ready.length} mark${ready.length === 1 ? "" : "s"} saved`)} className="btn-2 btn-small">Save the suggested mark for {ready.length === 1 ? "1 student" : `${ready.length} students`}</button>}
            <button onClick={() => saveMarksFile(data)} className="link min-h-11">Download as a spreadsheet</button>
          </div>

          <ul className="mt-4 border-t border-line">
            {students.map((s) => (
              <Student key={s.ref} s={s} data={data} code={code} busy={busy} twin={names.filter((n) => n === s.name.toLowerCase()).length > 1}
                onSave={(mark, note) => save([{ ref: s.ref, mark, note }], mark === null ? `${s.name}'s mark is taken back` : `${s.name}: ${mark} of ${outOf}`)} />
            ))}
          </ul>
          <p className="mt-6 text-soft">Students who joined but did nothing aren&apos;t listed.</p>
        </>
      )}
    </div>
  );
}

function Student({ s, data, code, busy, twin, onSave }: { s: MarkRow; data: Marks; code: string; busy: boolean; twin: boolean; onSave: (mark: number | null, note: string) => Promise<boolean> }) {
  const [mark, setMark] = useState(s.mark === null ? "" : String(s.mark));
  const [note, setNote] = useState(s.note);
  const [open, setOpen] = useState(false);
  useEffect(() => { setMark(s.mark === null ? "" : String(s.mark)); setNote(s.note); }, [s.mark, s.note]); // saved, or undone
  const value = mark.trim() === "" ? null : Number(mark);
  const bad = value !== null && !(value >= 0 && value <= data.out_of && Number.isInteger(value * 2));
  const changed = value !== s.mark || (value !== null && note.trim() !== s.note);
  const did = [`${s.answered} of ${data.questions} answered`, `${s.right} right first time`, s.fixed && `${s.fixed} fixed later`, s.lost && `lost ${times(s.lost)}`,
    s.asked && `asked ${times(s.asked)}`, s.drawings && `${s.drawings} drawing${s.drawings === 1 ? "" : "s"}`].filter(Boolean).join(", ");
  return (
    <li className="border-b border-line py-5">
      <form onSubmit={(e) => { e.preventDefault(); if (!bad && changed) void onSave(value, value === null ? "" : note.trim()); }} className="grid gap-x-8 gap-y-3 md:grid-cols-[1fr_auto] md:items-start">
        <div className="min-w-0">
          <h3 className="break-words">{s.name}</h3>
          <p className="text-soft">{did}</p>
          {twin && <p className="text-warn">More than one student used this name. Check whose work this is before you mark it.</p>}
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="link min-h-11" aria-label={`${open ? "Hide" : "See"} ${s.name}'s work`}>{open ? "Hide their work" : "See their work"}</button>
        </div>
        <div className="md:w-[330px]">
          <div className="flex flex-wrap items-center gap-2.5">
            <input value={mark} onChange={(e) => setMark(e.target.value)} inputMode="decimal" type="number" min={0} max={data.out_of} step={0.5} aria-invalid={bad} aria-label={`Mark for ${s.name}, out of ${data.out_of}`} className="field !w-[84px] text-center tabular-nums" />
            <span className="text-soft">of {data.out_of}</span>
            {changed ? <button disabled={busy || bad} className="btn btn-small">{value === null ? "Take back" : "Save"}</button>
              : s.mark !== null && <span className="flex items-center gap-1.5 text-good"><Icon name="yes" />Saved</span>}
          </div>
          {bad ? <p className="mt-2 text-bad" role="alert">Use 0 to {data.out_of}, in halves.</p>
            : <p className="mt-2 flex flex-wrap items-center gap-x-3 text-[15px] text-soft">{s.suggested === null ? "Too few answers to suggest a mark" : <>
              <span>Suggested {s.suggested}: {s.right} right{s.fixed ? ` and ${s.fixed} fixed` : ""} of {s.answered}</span>
              {value !== s.suggested && <button type="button" onClick={() => setMark(String(s.suggested))} className="link min-h-11" aria-label={`Use ${s.suggested} for ${s.name}`}>Use it</button>}</>}</p>}
          {value !== null && !bad && <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="A note they will see (optional)" aria-label={`Note for ${s.name}`} className="field mt-2" />}
        </div>
      </form>
      {open && <Work code={code} lessonId={data.lesson_id} s={s} />}
    </li>
  );
}

/** Everything behind the numbers: each answer, what they asked, where they were lost and what they drew. */
function Work({ code, lessonId, s }: { code: string; lessonId: number; s: MarkRow }) {
  const [work, setWork] = useState<StudentWork | null>(null), [error, setError] = useState("");
  useEffect(() => {
    api<StudentWork>(`/api/classrooms/${code}/marks/${s.ref}?lesson_id=${lessonId}`, { headers: { "x-teacher-token": classKey(code) ?? "" } })
      .then(setWork).catch((e: Error) => setError(e.message));
  }, [code, lessonId, s.ref]);
  if (error) return <p className="mt-3 text-bad" role="alert">{error}</p>;
  if (!work) return <div className="shimmer mt-3 h-40" role="status" aria-label="Opening their work" />;
  return (
    <div className="mt-3 grid gap-x-12 gap-y-8 rounded-[20px] bg-raise p-5 sm:p-6 lg:grid-cols-[1.5fr_1fr]">
      <ul className="space-y-4">
        {work.answers.map((a, i) => (
          <li key={i}>
            <p className="flex flex-wrap items-baseline justify-between gap-x-4"><b className="font-semibold">{a.question}</b><span className={`text-[15px] font-semibold ${RESULT[a.result][1]}`}>{RESULT[a.result][0]}</span></p>
            <p className="text-[15px] text-soft">{a.chosen && a.chosen !== a.answer && `Chose “${a.chosen}”. `}Right answer: {a.answer}{a.tries > 1 && `. ${a.tries} tries`}</p>
          </li>
        ))}
      </ul>
      <div className="space-y-6">
        {s.last_answer && <p className="text-soft">Last answer {new Date(s.last_answer).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p>}
        {work.lost.length > 0 && <div><h4 className="font-semibold">Said “I&apos;m lost” on</h4><p>{work.lost.join(", ")}</p></div>}
        {work.asked.length > 0 && <div><h4 className="font-semibold">Asked</h4><ul className="space-y-1">{work.asked.map((q, i) => <li key={i} className="break-words">{q}</li>)}</ul></div>}
        {work.drawings.map((d, i) => <figure key={i}><figcaption className="mb-2"><b className="font-semibold">Drew:</b> {d.prompt}</figcaption><Sheet strokes={d.strokes} label={`${s.name}'s drawing: ${d.prompt}`} /></figure>)}
      </div>
    </div>
  );
}
