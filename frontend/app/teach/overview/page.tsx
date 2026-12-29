"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import GainBar, { GainLegend } from "@/components/GainBar";
import TopicPicture from "@/components/TopicPicture";
import { useAccount } from "@/lib/account";
import { api, tokenKey, type Overview, type StudentRow, type TopicRow } from "@/lib/api";
import { savedClasses } from "@/lib/classes";
import { SAMPLE_OVERVIEW } from "@/lib/sampleProgress";

const STATUS: Record<StudentRow["status"], [string, string, string]> = { // label, dot, text
  help: ["Needs help", "bg-[var(--g-rani)]", "text-main"], watch: ["Keep an eye on", "bg-[var(--g-haldi)]", "text-warn"],
  ok: ["Doing well", "bg-[var(--g-mor)]", "text-good"], early: ["Too early to say", "bg-line", "text-soft"],
};
const reteach = (t: TopicRow) => `/board?topic=${encodeURIComponent(`${t.concept} (${t.topic})`.slice(0, 120))}`;
const people = (n: number) => `${n} student${n === 1 ? "" : "s"}`;

/** The teacher's view across every class: what to re-teach first, then who needs help, then lesson by lesson. */
export default function ClassReport() {
  const account = useAccount();
  const [data, setData] = useState<Overview | null>(null);
  const [sample, setSample] = useState(false);
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(() => {
    setError("");
    const classes = savedClasses().slice(0, 50).map((c) => ({ code: c.code, token: localStorage.getItem(tokenKey(c.code)) ?? "" }));
    if (!classes.length && !account) { setData({ classes: 0, topics: [], students: [], lessons: [] }); return; }
    api<Overview>("/api/overview", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ classes }), retries: 4,
    }).then(setData).catch((e: Error) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one person, not one object
  }, [account?.email]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("sample")) { setSample(true); setData(SAMPLE_OVERVIEW); return; }
    if (account !== undefined) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, account === undefined]);

  if (error) {
    return (
      <div className="mt-20 text-center">
        <p role="alert">{error}</p>
        <button onClick={load} className="btn mt-5">Try again</button>
      </div>
    );
  }
  if (!data) return <div className="space-y-4 py-6"><p className="text-soft" role="status">Opening your classes. The first visit of the day can take a minute.</p><div className="shimmer h-40" /><div className="shimmer h-72" /></div>;
  if (!data.lessons.length) {
    return (
      <div className="grid items-center gap-10 py-8 md:grid-cols-[1fr_minmax(0,420px)] md:gap-20">
        <div>
          <h1>Know what to teach again</h1>
          <p className="lead mt-5">Run a live class where students answer the questions. This page then shows the topics they didn&apos;t get, and the students who need you.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/teach" className="btn">Start a live class</Link>
            <a href="/teach/overview?sample" className="btn-2">See a sample report</a>
          </div>
        </div>
        <TopicPicture name="limiting factors" clarity={0.35} count={4200} className="max-md:hidden" />
      </div>
    );
  }

  const [top] = data.topics;
  const urgent = data.students.filter((s) => s.status === "help" || s.status === "watch");
  const shown = showAll ? data.students : urgent;
  const classCount = new Set(data.lessons.map((l) => l.code)).size;

  const share = (t: TopicRow) => (t.answers ? t.right / t.answers : 0);
  const shownAs = (t: TopicRow) => (t.answers ? 0.08 + share(t) * 0.8 : 0.1);
  const groups = (Object.keys(STATUS) as StudentRow["status"][]).map((k) => [k, data.students.filter((s) => s.status === k).length] as const).filter(([, n]) => n);

  return (
    <div className="space-y-20 pb-8 pt-2">
      {sample && <p className="-mb-12 text-soft">A sample report with made-up classes. <Link href="/teach" className="link">Start a live class</Link> to get your own.</p>}
      <section className="grid items-center gap-8 md:grid-cols-[1fr_minmax(0,460px)] md:gap-20">
        <div>
          {top ? (
            <>
              <h1>Teach {top.concept} again first</h1>
              <p className="lead mt-5 max-w-[34em]">
                {top.right} of {top.answers} answers were right in class{top.lost ? `, and ${people(top.lost)} said they were lost` : ""}.
                {top.revised >= 3 && ` Students revised ${top.revised} of those: ${top.before} were right before, ${top.after} are now.`}
              </p>
              <Link href={reteach(top)} className="btn mt-7">Make a new lesson on it</Link>
            </>
          ) : (
            <>
              <h1>Nothing needs teaching again</h1>
              <p className="lead mt-5 max-w-[34em]">No topic with enough answers fell below 70% right. Topics appear here when they do.</p>
            </>
          )}
        </div>
        <TopicPicture name={top?.concept ?? "photosynthesis"} visual={top?.visual} clarity={top ? shownAs(top) : 1} count={4600} className="max-md:order-first max-md:mx-auto max-md:max-w-[280px]" />
      </section>

      {data.topics.length > 0 && (
        <section>
          <h2>How clear each topic is</h2>
          <ul className="mt-6 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {data.topics.map((t, i) => (
              <li key={i} className="grid grid-cols-[116px_1fr] gap-4">
                <TopicPicture name={t.concept} visual={t.visual} clarity={shownAs(t)} count={1300} />
                <div className="min-w-0">
                  <h3>{t.concept}</h3>
                  <ul className="mt-1.5 space-y-0.5 text-[15px] leading-snug text-soft">
                    {t.classes.map((c) => <li key={c.code}>{c.title}: <b className="font-semibold text-ink tabular-nums">{c.answers ? `${Math.round((c.right / c.answers) * 100)}% right` : `${c.lost} lost`}</b></li>)}
                  </ul>
                  <Link href={reteach(t)} className="link inline-block py-2.5" aria-label={`Teach ${t.concept} again`}>Teach again</Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid gap-8 md:grid-cols-[1fr_1.6fr] md:gap-20">
        <div>
          <h2>Who needs help</h2>
          <p className="mt-2 text-soft">{people(data.students.length)} in {classCount} class{classCount === 1 ? "" : "es"}</p>
          <div className="mt-5 flex max-w-sm flex-wrap gap-1.5" aria-hidden>
            {groups.flatMap(([k, n]) => Array.from({ length: n }, (_, i) => <i key={k + i} className={`h-5 w-5 rounded-full ${STATUS[k][1]}`} />))}
          </div>
          <ul className="mt-4 space-y-1">{groups.map(([k, n]) => <li key={k} className="flex items-center gap-2.5"><span className={`h-3 w-3 rounded-full ${STATUS[k][1]}`} aria-hidden /><b className="tabular-nums">{n}</b> {STATUS[k][0].toLowerCase()}</li>)}</ul>
        </div>
        <div>
          <ul>
            {shown.map((s, i) => (
              <li key={i} className="border-b border-line py-4 first:pt-0">
                <p className="flex items-baseline justify-between gap-3"><b className="min-w-0 truncate text-lg font-semibold">{s.name}</b><span className={`shrink-0 font-semibold ${STATUS[s.status][2]}`}>{STATUS[s.status][0]}</span></p>
                {s.weak.length > 0 && <p>Stuck on {s.weak.join(", ")}</p>}
                <p className="text-soft">{reason(s)}</p>
              </li>
            ))}
            {!shown.length && <li>Nobody stands out right now.</li>}
          </ul>
          {data.students.length > urgent.length && <button onClick={() => setShowAll(!showAll)} className="link mt-3 min-h-11">{showAll ? "Show only who needs help" : `Show all ${people(data.students.length)}`}</button>}
        </div>
      </section>

      <section className="grid gap-8 md:grid-cols-[1fr_1.6fr] md:gap-20">
        <div><h2 className="mb-4">Every lesson so far</h2><GainLegend /></div>
        <ul className="space-y-7">
          {data.lessons.map((l, i) => (
            <li key={i}>
              <p className="mb-2 leading-snug">
                {sample ? <b className="font-semibold">{l.topic}</b> : <Link href={`/teach/${l.code}`} className="font-semibold hover:underline">{l.topic}</Link>}
                <span className="block text-[15px] text-soft">{l.title}, {people(l.students)}, {new Date(l.taught_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
              </p>
              <GainBar before={l.first_right} after={l.now_right} total={l.answers} />
              {l.lesson_id && <Link href={`/teach/${l.code}/marks?lesson=${l.lesson_id}`} className="link inline-block py-2.5" aria-label={`Each student's work and marks for ${l.topic}, ${l.title}`}>Each student&apos;s work and marks</Link>}
            </li>
          ))}
        </ul>
      </section>
      <p className="max-w-3xl border-t border-line pt-6 text-soft">
        Worked out from students&apos; answers, revision and “I&apos;m lost” taps, not guessed by AI. A student needs at least three of these before the page says anything about them.
      </p>
    </div>
  );
}

function reason(s: StudentRow): string {
  const parts = [s.answered ? `${s.right} of ${s.answered} right in class` : "No class answers"];
  if (s.lost) parts.push(`lost ${s.lost === 1 ? "once" : `${s.lost} times`}`);
  parts.push(s.revised ? `${s.now_right} of ${s.cards} right after revising` : "hasn't revised yet");
  return parts.join(", ");
}
