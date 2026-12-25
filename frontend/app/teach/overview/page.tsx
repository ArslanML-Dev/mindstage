"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import GainBar, { GainLegend } from "@/components/GainBar";
import HouseSeats from "@/components/HouseSeats";
import { useAccount } from "@/lib/account";
import { api, tokenKey, type Overview, type StudentRow, type TopicRow } from "@/lib/api";
import { savedClasses } from "@/lib/classes";
import { SAMPLE_OVERVIEW } from "@/lib/sampleProgress";

const STATUS: Record<StudentRow["status"], [string, string]> = {
  help: ["Needs help", "bg-warn text-ink"],
  watch: ["Keep an eye on", "border border-spot text-spot"],
  early: ["Too early to say", "border border-line text-mist"],
  ok: ["Doing well", "border border-good/60 text-good"],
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
        <button onClick={load} className="press mt-5 rounded-full bg-spot px-6 py-3 font-semibold text-ink">Try again</button>
      </div>
    );
  }
  if (!data) return <div className="space-y-4 py-6"><p className="text-mist" role="status">Opening your classes. The first visit of the day can take a minute.</p><div className="shimmer h-40" /><div className="shimmer h-72" /></div>;
  if (!data.lessons.length) {
    return (
      <div className="scene-in mx-auto max-w-2xl py-10">
        <h1 className="text-5xl leading-[1.02] sm:text-6xl">Know what to <em className="gilded pr-2">teach again.</em></h1>
        <p className="mt-5 text-lg text-mist">
          Run a live class where students answer the checkpoints. This page then shows the topics that didn&apos;t land in
          any of your classes, and the students who need you.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/teach" className="press rounded-full bg-spot px-7 py-3.5 text-lg font-semibold text-ink hover:bg-paper">Start a live class</Link>
          <a href="/teach/overview?sample" className="press rounded-full border border-line px-6 py-3.5 font-semibold hover:border-spot">See a sample report</a>
        </div>
      </div>
    );
  }

  const [top, ...others] = data.topics;
  const urgent = data.students.filter((s) => s.status === "help" || s.status === "watch");
  const shown = showAll ? data.students : urgent;
  const classCount = new Set(data.lessons.map((l) => l.code)).size;

  return (
    <div className="space-y-16 py-6">
      {sample && (
        <p className="rounded-xl border border-line bg-panel px-4 py-3 text-sm text-mist">
          This is a sample report with made-up classes. <Link href="/teach" className="text-spot underline underline-offset-4">Start a live class</Link> to get your own.
        </p>
      )}
      <section className="scene-in grid items-center gap-10 lg:grid-cols-[1.25fr_1fr]">
        <div>
        <p className="eyebrow">Class report, {classCount} class{classCount === 1 ? "" : "es"}, {people(data.students.length)}</p>
        {top ? (
          <>
            <h1 className="mt-4 max-w-4xl text-4xl leading-[1.05] sm:text-5xl">Teach <em className="gilded pr-2">{top.concept}</em> again first.</h1>
            <p className="mt-4 max-w-2xl text-lg text-mist">
              {top.right} of {top.answers} answers were right in class{top.lost ? `, and ${people(top.lost)} said they were lost` : ""}.
              {top.revised >= 3 && ` Students revised ${top.revised} of those: ${top.before} were right before, ${top.after} are now.`}
            </p>
            <Link href={reteach(top)} className="press mt-7 inline-block rounded-full bg-spot px-8 py-3.5 text-lg font-semibold text-ink hover:bg-paper">Teach it on the board</Link>
          </>
        ) : (
          <>
            <h1 className="mt-4 text-4xl leading-[1.05] sm:text-6xl">Nothing needs teaching again.</h1>
            <p className="mt-4 max-w-2xl text-lg text-mist">No topic with enough answers fell below 70% right. Topics appear here when they do.</p>
          </>
        )}
        </div>
        <HouseSeats students={data.students} />
      </section>

      <div className="grid gap-14 lg:grid-cols-[1.1fr_1fr]">
        <section>
          <h2 className="text-3xl">Who needs help</h2>
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {shown.map((s, i) => (
              <li key={i} className="py-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-lg font-semibold">{s.name}</p>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${STATUS[s.status][1]}`}>{STATUS[s.status][0]}</span>
                </div>
                <p className="mt-1 text-sm text-mist">{reason(s)}</p>
                {s.weak.length > 0 && <p className="mt-1 text-sm">Stuck on {s.weak.join(", ")}</p>}
              </li>
            ))}
            {!shown.length && <li className="py-4 text-mist">Nobody stands out right now.</li>}
          </ul>
          {data.students.length > urgent.length && (
            <button onClick={() => setShowAll(!showAll)} className="press mt-3 py-2.5 text-sm text-mist underline underline-offset-4 hover:text-paper">
              {showAll ? "Show only who needs help" : `Show all ${people(data.students.length)}`}
            </button>
          )}
        </section>

        <section>
          <h2 className="text-3xl">Topics that didn&apos;t land</h2>
          {!data.topics.length && <p className="mt-5 text-mist">None so far.</p>}
          <ul className="mt-5 space-y-7">
            {[top, ...others].filter(Boolean).map((t, i) => (
              <li key={i}>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-xl">{t.concept}</h3>
                  <Link href={reteach(t)} className="shrink-0 py-1 text-sm text-spot hover:underline" aria-label={`Teach ${t.concept} again`}>Teach again</Link>
                </div>
                <ul className="mt-2 space-y-2">
                  {t.classes.map((c) => {
                    const pct = c.answers ? Math.round((c.right / c.answers) * 100) : null;
                    return (
                      <li key={c.code} className="flex items-center gap-3 text-sm">
                        <span className="w-28 truncate text-mist" title={c.title}>{c.title}</span>
                        <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-line" aria-hidden>
                          <span className={`block h-full rounded-full ${pct !== null && pct < 50 ? "bg-warn" : "bg-mist"}`} style={{ width: `${pct ?? 0}%` }} />
                        </span>
                        <span className="w-24 text-right tabular-nums">{pct === null ? `${c.lost} lost` : `${pct}% right`}</span>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-3xl">Lesson by lesson</h2>
          <GainLegend />
        </div>
        <ul className="mt-6 space-y-6">
          {data.lessons.map((l, i) => {
            const label = (
              <>{l.topic} <span className="text-sm text-mist">{l.title}, {people(l.students)}, {new Date(l.taught_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span></>
            );
            return (
              <li key={i} className="grid items-center gap-2 md:grid-cols-2 md:gap-8">
                {sample ? <p>{label}</p> : <Link href={`/teach/${l.code}`} className="hover:text-spot">{label}</Link>}
                <GainBar before={l.first_right} after={l.now_right} total={l.answers} />
              </li>
            );
          })}
        </ul>
      </section>
      <p className="border-t border-line pt-5 text-sm text-mist">
        Worked out from checkpoint answers, revision and &ldquo;I&apos;m lost&rdquo; taps, not guessed by AI. A student needs at least three of
        these before the page says anything about them. The report opens with the class keys saved in this browser.
      </p>
    </div>
  );
}

function reason(s: StudentRow): string {
  const parts = [s.answered ? `${s.right} of ${s.answered} right in class` : "No class answers"];
  if (s.lost) parts.push(`lost on ${s.lost} scene${s.lost === 1 ? "" : "s"}`);
  parts.push(s.revised ? `${s.now_right} of ${s.cards} right after revising` : "hasn't revised yet");
  return parts.join(", ");
}
