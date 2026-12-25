"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import CopyButton from "@/components/CopyButton";
import GainBar, { GainLegend } from "@/components/GainBar";
import LightRig from "@/components/LightRig";
import MistakeCoach from "@/components/MistakeCoach";
import QuizCard from "@/components/QuizCard";
import { useAccount } from "@/lib/account";
import { api, sendReview, type PlanCard, type Progress } from "@/lib/api";
import { shuffledOrder } from "@/lib/revise";
import { SAMPLE_PROGRESS } from "@/lib/sampleProgress";
import { adoptKey, cleanCode, currentName, dropKey, existingKey, keepProgress, keptProgress, showCode } from "@/lib/student";

/** key: a guest's private key, or "account" when the sign-in says who it is. */
const loadProgress = (key: string) => api<Progress>("/api/me", key === ACCOUNT ? undefined : { headers: { "x-student-key": key } });
const ACCOUNT = "account";
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** A student's own page: one thing to do now, then what is shaky and how far they have come. */
export default function MyProgress() {
  const account = useAccount();
  const [who, setWho] = useState<{ name: string; key: string } | null>(null);
  const [sample, setSample] = useState(false);
  const [data, setData] = useState<Progress | null>(null);
  const [error, setError] = useState("");
  const [session, setSession] = useState<PlanCard[] | null>(null);

  const load = useCallback((key: string) => {
    setError("");
    // Show the last copy straight away: the free server can take a minute to wake up.
    const kept = keptProgress(key);
    if (kept) setData(kept);
    loadProgress(key).then((p) => { setData(p); keepProgress(key, p); })
      .catch((e: Error) => { if (!kept) setError(e.message); });
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("sample")) {
      setSample(true);
      setData(SAMPLE_PROGRESS);
      return;
    }
    if (account === undefined) return;
    const name = account?.name ?? currentName();
    const key = account ? ACCOUNT : existingKey(name);
    setData(null);
    setWho({ name, key });
    if (key) load(key);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one person, not one object
  }, [load, account?.email, account === undefined]);

  if (session) {
    return <Session cards={session} who={sample ? null : who} onDone={() => { setSession(null); if (who?.key) load(who.key); }} />;
  }
  if (!sample && who && !who.key) {
    return <Welcome onCode={(name, key) => { adoptKey(name, key); setWho({ name, key }); load(key); }} />;
  }
  if (error) {
    return (
      <div className="mt-20 text-center">
        <p role="alert">{error}</p>
        <button onClick={() => who && load(who.key)} className="press mt-5 rounded-full bg-spot px-6 py-3 font-semibold text-ink">Try again</button>
      </div>
    );
  }
  if (!data) return <div className="mx-auto max-w-3xl space-y-4 py-6" aria-label="Loading your progress"><div className="shimmer h-40" /><div className="shimmer h-56" /></div>;

  const count = (r: PlanCard["reason"]) => data.due.filter((c) => c.reason === r).length;
  const why = [count("missed") && `${count("missed")} you got wrong`, count("lost") && `${count("lost")} from a scene you were lost on`,
    count("due") && `${count("due")} due for a refresh`].filter(Boolean).join(", ");
  const n = data.due.length;

  return (
    <div className="mx-auto max-w-3xl space-y-14 py-6">
      {sample && <SampleNote />}
      <section className="scene-in">
        <p className="eyebrow">{sample ? "Sample progress" : `${data.name || who?.name}'s progress`}</p>
        {n > 0 ? (
          <>
            <h1 className="mt-4 text-5xl leading-[1.02] sm:text-6xl">Today, <em className="gilded pr-2">{plural(n, "question")}.</em></h1>
            <p className="mt-4 max-w-xl text-lg text-mist">
              {why[0].toUpperCase() + why.slice(1)}. {data.due_total > n && `${data.due_total - n} more can wait for the next round.`}
            </p>
            <button onClick={() => setSession(data.due)}
              className="press mt-7 rounded-full bg-spot px-8 py-3.5 text-lg font-semibold text-ink hover:bg-paper">Start revising</button>
          </>
        ) : (
          <>
            <h1 className="mt-4 text-5xl leading-[1.02] sm:text-6xl">{data.concepts.length ? "You're done for today." : "Nothing here yet."}</h1>
            <p className="mt-4 max-w-xl text-lg text-mist">
              {data.next_due ? `Your next question comes back ${dayText(data.next_due)}. The gap is what makes it stick.`
                : "Answer the checkpoints in your next class. Whatever you miss turns into a short plan on this page."}
            </p>
            {!data.concepts.length && <Link href="/join" className="press mt-7 inline-block rounded-full bg-spot px-8 py-3.5 text-lg font-semibold text-ink hover:bg-paper">Join a class</Link>}
          </>
        )}
      </section>

      {data.concepts.length > 0 && (
        <section>
          <h2 className="text-3xl">Your stage</h2>
          <p className="mt-2 max-w-xl text-mist">Every topic is a light. It comes up when you answer from memory, days apart, and goes dark when you miss.</p>
          <LightRig concepts={data.concepts} />
        </section>
      )}

      {data.lessons.length > 0 && (
        <section>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-3xl">How far you&apos;ve come</h2>
            <GainLegend />
          </div>
          <ul className="mt-6 space-y-6">
            {data.lessons.map((l, i) => (
              <li key={i}>
                <p className="mb-2 flex justify-between gap-3">
                  <span>{l.topic}</span>
                  <span className="shrink-0 text-sm text-mist">{shortDate(l.taught_at)}</span>
                </p>
                <GainBar before={l.first_right} after={l.now_right} total={l.questions} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {who?.key === ACCOUNT && <p className="border-t border-line pt-6 text-sm text-mist">Saved to your account. <Link href="/account" className="text-spot underline underline-offset-4">Password, devices and your data</Link></p>}
      {who?.key && who.key !== ACCOUNT && <YourData who={who} onForgotten={() => { dropKey(who.name); setData(null); setWho({ name: who.name, key: "" }); }} />}
    </div>
  );
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

function dayText(iso: string): string {
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(new Date(iso)) - midnight(new Date())) / 86_400_000);
  return days <= 0 ? "later today" : days === 1 ? "tomorrow" : `in ${days} days`;
}

function SampleNote() {
  return (
    <p className="rounded-xl border border-line bg-panel px-4 py-3 text-sm text-mist">
      This is a sample with a made-up student. <Link href="/join" className="text-spot underline underline-offset-4">Join a class</Link> to get your own.
    </p>
  );
}

/** Runs through today's cards. A missed card shows the scene it came from and returns two cards later. */
function Session({ cards, who, onDone }: { cards: PlanCard[]; who: { name: string; key: string } | null; onDone: () => void }) {
  const [queue, setQueue] = useState(cards);
  const [order, setOrder] = useState(() => shuffledOrder(4));
  const [picked, setPicked] = useState<number | null>(null);
  const [back, setBack] = useState<number | null>(null);
  const [saveError, setSaveError] = useState("");
  const [step, setStep] = useState(0);
  const [missed, setMissed] = useState<string[]>([]);
  const card = queue[0];
  const left = new Set(queue.map((c) => `${c.lesson_id}-${c.concept}-${c.question}-${c.mcq.question}`)).size;

  async function save(c: PlanCard, choice: number) {
    setSaveError("");
    if (!who) { setBack(choice === c.mcq.answer_index ? 1 : 0); return; }
    try {
      const out = await sendReview(c.code, who.key, { student: who.name, lesson_id: c.lesson_id, scene: c.scene, question: c.question, choice });
      setBack(out.back_in_days);
    } catch (e) {
      setSaveError((e as Error).message);
    }
  }

  function pick(choice: number) {
    if (picked !== null) return;
    setPicked(choice);
    if (choice !== card.mcq.answer_index && !missed.includes(card.concept)) setMissed([...missed, card.concept]);
    void save(card, choice);
  }

  function next() {
    const rest = queue.slice(1);
    if (picked !== card.mcq.answer_index) rest.splice(Math.min(2, rest.length), 0, card);
    setQueue(rest);
    setPicked(null);
    setBack(null);
    setSaveError("");
    setOrder(shuffledOrder(4));
    setStep(step + 1);
    window.scrollTo({ top: 0 });
  }

  if (!card) {
    return (
      <div className="scene-in mx-auto mt-16 max-w-xl text-center">
        <h1 className="gilded text-5xl sm:text-6xl">Take a bow.</h1>
        <p className="mt-5 text-lg text-mist">
          {missed.length ? `You got every card right in the end. ${missed.join(", ")} took more than one try, so expect to see ${missed.length > 1 ? "them" : "it"} again soon.`
            : `All ${cards.length} right the first time.`}
        </p>
        <button onClick={onDone} autoFocus className="press mt-8 rounded-full bg-spot px-7 py-3 font-semibold text-ink hover:bg-paper">See my progress</button>
      </div>
    );
  }
  const right = picked === card.mcq.answer_index;
  return (
    <div className="mx-auto max-w-2xl space-y-5 py-4">
      <div className="flex items-center justify-between gap-4 text-sm text-mist">
        <p aria-live="polite">{left} left</p>
        <button onClick={onDone} className="press min-h-11 px-2 hover:text-paper">Stop for now</button>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
        <div className="h-full bg-spot transition-[width] duration-500" style={{ width: `${((cards.length - left) / cards.length) * 100}%` }} />
      </div>
      <QuizCard key={step} eyebrow={card.concept} q={card.mcq} order={order} picked={picked} onPick={pick}>
        <p className={right ? "text-good" : ""}>{right ? "Right. " : "Not this time. "}{card.mcq.why}</p>
        {!right && (
          <div className="rounded-xl bg-ink/60 p-4 text-[15px] leading-relaxed">
            <p>{card.story}</p>
            {card.analogy && <p className="mt-2 italic text-mist">{card.analogy}</p>}
          </div>
        )}
        {!right && who && <MistakeCoach card={card} choice={picked!} />}
        {saveError ? (
          <p className="text-sm text-warn" role="alert">
            This answer wasn&apos;t saved. {saveError}{" "}
            <button onClick={() => save(card, picked!)} className="underline underline-offset-4">Save it again</button>
          </p>
        ) : right && back !== null && back > 0 && (
          <p className="text-sm text-mist">Back in {plural(back, "day")}.</p>
        )}
        <button onClick={next} autoFocus className="press rounded-full bg-spot px-6 py-3 font-semibold text-ink hover:bg-paper">
          {queue.length === 1 && right ? "Finish" : "Next question"}
        </button>
      </QuizCard>
    </div>
  );
}

/** First visit on this device: join a class, bring a progress code from another phone, or look at a sample. */
function Welcome({ onCode }: { onCode: (name: string, key: string) => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const p = await loadProgress(code);
      if (!p.name) throw new Error("No progress is saved under that code. Check it on your other device.");
      onCode(p.name, code);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="scene-in mx-auto max-w-xl py-10">
      <h1 className="text-5xl leading-[1.02] sm:text-6xl">Turn what you missed into <em className="gilded pr-2">what you know.</em></h1>
      <p className="mt-5 text-lg text-mist">
        Join a class and answer the checkpoints. The questions you miss come back here as a short plan, and return until they stick.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/join" className="press rounded-full bg-spot px-7 py-3.5 text-lg font-semibold text-ink hover:bg-paper">Join a class</Link>
        <Link href="/signin?next=/me" className="press rounded-full border border-line px-6 py-3.5 font-semibold hover:border-spot">Sign in</Link>
        <a href="/me?sample" className="press rounded-full border border-line px-6 py-3.5 font-semibold hover:border-spot">See a sample</a>
      </div>
      <form onSubmit={submit} className="mt-14 border-t border-line pt-6">
        <label htmlFor="progress-code" className="font-semibold">Have a progress code?</label>
        <p className="mt-1 text-sm text-mist">It&apos;s on My progress on your other device, if you use MindStage without an account.</p>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input id="progress-code" value={showCode(code)} onChange={(e) => setCode(cleanCode(e.target.value))} autoComplete="off" spellCheck={false}
            placeholder="ABCDE-FGHJK-LMNPQ-RSTUV"
            className="min-w-0 flex-1 rounded-lg border border-line bg-ink px-4 py-3 font-mono outline-none focus:border-spot" />
          <button disabled={busy || code.length < 20} className="press rounded-full border border-spot px-6 py-3 font-semibold text-spot hover:bg-spot hover:text-ink disabled:opacity-50">
            {busy ? "Opening…" : "Open it"}
          </button>
        </div>
        {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}
      </form>
    </div>
  );
}

function YourData({ who, onForgotten }: { who: { name: string; key: string }; onForgotten: () => void }) {
  const [show, setShow] = useState(false);
  const [sure, setSure] = useState(false);
  const [error, setError] = useState("");

  async function forget() {
    setError("");
    try {
      await api("/api/me/forget", { method: "POST", headers: { "x-student-key": who.key } });
      onForgotten();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <section className="border-t border-line pt-6 text-sm text-mist">
      <h2 className="text-xl text-paper">Your data</h2>
      <p className="mt-2 max-w-xl">
        You&apos;re not signed in, so this browser holds a private code that opens your progress. Your teachers see your name, your
        answers and which topics you revised in their own classes, never the code.
      </p>
      <p className="mt-2 max-w-xl">
        <Link href="/signin?new&next=/me" className="text-spot underline underline-offset-4">Create an account</Link> to keep your progress if this phone is lost or its browser is cleared.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {show ? (
          <><code className="rounded-lg bg-panel px-3 py-2 font-mono text-paper">{showCode(who.key)}</code><CopyButton text={showCode(who.key)} label="Copy code" /></>
        ) : (
          <button onClick={() => setShow(true)} className="press rounded-full border border-line px-4 py-2.5 text-paper hover:border-spot">Use on another device</button>
        )}
        {!sure && <button onClick={() => setSure(true)} className="press px-2 py-2.5 underline underline-offset-4 hover:text-paper">Delete my progress</button>}
      </div>
      {show && <p className="mt-2">Anyone with this code can open your progress, so don&apos;t post it.</p>}
      {sure && (
        <div className="mt-4 rounded-xl border border-line bg-panel p-4">
          <p className="text-paper">Delete your progress for good?</p>
          <p className="mt-1">Your revision history goes, and your name comes off your class answers. This can&apos;t be undone.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button onClick={forget} className="press rounded-full bg-red-400 px-5 py-2.5 font-semibold text-ink">Delete it</button>
            <button onClick={() => setSure(false)} className="press rounded-full border border-line px-5 py-2.5 text-paper">Keep it</button>
          </div>
          {error && <p className="mt-3 text-red-400" role="alert">{error}</p>}
        </div>
      )}
    </section>
  );
}
