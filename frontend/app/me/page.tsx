"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import CopyButton from "@/components/CopyButton";
import GainBar, { GainLegend } from "@/components/GainBar";
import HoldButton from "@/components/HoldButton";
import MistakeCoach from "@/components/MistakeCoach";
import QuizCard from "@/components/QuizCard";
import SceneHead from "@/components/SceneHead";
import TopicPicture from "@/components/TopicPicture";
import { useAccount } from "@/lib/account";
import { api, sendReview, type PlanCard, type Progress } from "@/lib/api";
import { modelById } from "@/lib/models";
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
    return <div className="mt-20 text-center"><p role="alert">{error}</p><button onClick={() => who && load(who.key)} className="btn mt-5">Try again</button></div>;
  }
  if (!data) return <div className="grid gap-8 py-10 md:grid-cols-2" role="status" aria-label="Loading your progress"><div className="shimmer h-56" /><div className="shimmer h-56" /></div>;

  const count = (r: PlanCard["reason"]) => data.due.filter((c) => c.reason === r).length;
  const why = [count("missed") && `${count("missed")} you got wrong`, count("lost") && `${count("lost")} from a part you were lost on`,
    count("due") && `${count("due")} due for a refresh`].filter(Boolean).join(", ");
  const n = data.due.length;

  const next = data.due[0], weakest = data.concepts[0];

  return (
    <div className="space-y-16 pb-8 pt-2">
      {sample && <SampleNote />}
      <section className="grid items-center gap-6 md:grid-cols-[1fr_minmax(0,420px)] md:gap-20">
        <div>
          {n > 0 ? (
            <>
              <h1>{plural(n, "question")} today</h1>
              <p className="lead mb-7 mt-5 max-w-[32em]">{why[0].toUpperCase() + why.slice(1)}. {data.due_total > n && `${data.due_total - n} more can wait for the next round.`}</p>
              <button onClick={() => setSession(data.due)} className="btn">Start</button>
            </>
          ) : (
            <>
              <h1>{data.concepts.length ? "Done for today" : "Nothing here yet"}</h1>
              <p className="lead mb-7 mt-5 max-w-[32em]">
                {data.next_due ? `Your next question comes back ${dayText(data.next_due)}. The gap is what makes it stick.`
                  : "Answer the questions in your next class. Whatever you miss turns into a short plan on this page."}
              </p>
              {!data.concepts.length && <Link href="/join" className="btn">Join a class</Link>}
            </>
          )}
        </div>
        <TopicPicture name={next?.concept ?? weakest?.concept ?? "progress"} visual={next?.visual ?? weakest?.visual} clarity={next ? 0.2 : weakest ? CLARITY[weakest.status] : 0.1} count={4200} className="max-md:order-first max-md:mx-auto max-md:max-w-[300px]" />
      </section>

      {data.concepts.length > 0 && <Topics concepts={data.concepts} />}

      {data.lessons.length > 0 && (
        <section className="grid gap-8 md:grid-cols-[1fr_1.6fr] md:gap-20">
          <div><h2 className="mb-4">How far you&apos;ve come</h2><GainLegend /></div>
          <ul className="space-y-7">
            {data.lessons.map((l, i) => (
              <li key={i}>
                <p className="mb-2 flex justify-between gap-3"><b className="font-semibold">{l.topic}</b><span className="shrink-0 text-soft">{shortDate(l.taught_at)}</span></p>
                <GainBar before={l.first_right} after={l.now_right} total={l.questions} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {!!data.marks?.length && (
        <section className="grid gap-8 md:grid-cols-[1fr_1.6fr] md:gap-20">
          <div><h2>Marks from your teacher</h2><p className="mt-2 text-soft">Only you and your teacher can see these.</p></div>
          <ul>
            {data.marks.map((m, i) => (
              <li key={i} className="flex items-baseline justify-between gap-4 border-b border-line py-4 first:pt-0">
                <div className="min-w-0"><b className="font-semibold">{m.topic}</b><p className="text-[15px] text-soft">{m.title}, {shortDate(m.given_at)}</p>{m.note && <p className="mt-1 break-words">{m.note}</p>}</div>
                <p className="shrink-0 tabular-nums"><b className="text-xl font-semibold">{m.mark}</b> of {m.out_of}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {who?.key === ACCOUNT && <p className="border-t border-line pt-6 text-soft">Saved to your account. <Link href="/account" className="link">Password, devices and your data</Link></p>}
      {who?.key && who.key !== ACCOUNT && <YourData who={who} onForgotten={() => { dropKey(who.name); setData(null); setWho({ name: who.name, key: "" }); }} />}
    </div>
  );
}

const CLARITY = { shaky: 0.22, building: 0.52, solid: 1 } as const;
const FIRST = 10;

/** Every topic as its picture from class. It sharpens as the topic sticks, so the page shows what they know. */
function Topics({ concepts }: { concepts: Progress["concepts"] }) {
  const [all, setAll] = useState(false);
  const note = (c: Progress["concepts"][number]) => (c.status === "solid" ? "You know this" : c.status === "building" ? "Getting clearer" : c.lost && !c.missed ? "You were lost here" : "Work on this");
  return (
    <section>
      <h2>What&apos;s clear, and what isn&apos;t yet</h2>
      <ul className="mt-6 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-9">
        {(all ? concepts : concepts.slice(0, FIRST)).map((c, i) => (
          <li key={i}>
            <TopicPicture name={c.concept} visual={c.visual} clarity={CLARITY[c.status]} count={1500} label={`${c.concept}: ${note(c)}`} />
            <b className="mt-2 block font-semibold leading-tight">{c.concept}</b>
            <span className="text-[15px] text-soft">{note(c)}</span>
          </li>
        ))}
      </ul>
      {concepts.length > FIRST && <button onClick={() => setAll(!all)} className="link mt-5 min-h-11">{all ? "Show fewer" : `Show all ${concepts.length} topics`}</button>}
    </section>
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
    <p className="text-soft">
      This is a sample with a made-up student. <Link href="/join" className="link">Join a class</Link> to get your own.
    </p>
  );
}

/** Runs through today's cards. A missed card shows the lesson it came from and returns two cards later. */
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
    const last = cards.find((c) => c.concept === missed[0]) ?? cards[0];
    return (
      <div className="grid justify-items-center gap-4 pb-10 pt-2 text-center">
        <TopicPicture name={last.concept} visual={last.visual} start={0.2} clarity={1} count={4200} className="max-w-[min(400px,80vw)]" />
        <h1 className="!text-[clamp(2rem,3.4vw,3rem)]">Clearer than when you started</h1>
        <p className="lead max-w-xl">
          {missed.length ? `You got every question right in the end. ${missed.join(", ")} took more than one try, so expect to see ${missed.length > 1 ? "them" : "it"} again soon.`
            : `All ${cards.length} right the first time.`}
        </p>
        <button onClick={onDone} autoFocus className="btn mt-2">See my progress</button>
      </div>
    );
  }
  const right = picked === card.mcq.answer_index;
  return (
    <div className="pb-8">
      <div className="flex items-center justify-between gap-4 text-soft">
        <p aria-live="polite">{left} left</p>
        <button onClick={onDone} className="link min-h-11">Stop for now</button>
      </div>
      <div className="grid items-center gap-6 md:grid-cols-2 md:gap-20">
        <TopicPicture key={step} name={card.concept} visual={card.visual} start={0.2} clarity={picked === null ? 0.35 : right ? 1 : 0.35} count={4200} className="max-md:mx-auto max-md:max-w-[min(240px,60vw)]" />
        <QuizCard key={`q${step}`} topic={card.concept} q={card.mcq} order={order} picked={picked} onPick={pick}>
          <p><b className="block text-[1.2rem]">{right ? "That's right" : "Not this time"}</b>{card.mcq.why}</p>
          {!right && <div className="rounded-[20px] bg-raise p-5"><p>{card.story}</p>{card.analogy && <p className="mt-2 text-soft">{card.analogy}</p>}</div>}
          {!right && who && <MistakeCoach card={card} choice={picked!} />}
          {saveError ? (
            <p className="text-warn" role="alert">This answer wasn&apos;t saved. {saveError}{" "}<button onClick={() => save(card, picked!)} className="underline underline-offset-4">Save it again</button></p>
          ) : right && back !== null && back > 0 && <p className="text-soft">It comes back in {plural(back, "day")}.</p>}
          <button onClick={next} autoFocus className="btn">{queue.length === 1 && right ? "Finish" : "Next question"}</button>
        </QuizCard>
      </div>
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
    <>
      <SceneHead model={modelById("dna")!} clarity={0.55}>
        <h1>What you missed becomes what you know</h1>
        <p className="lead mt-5 max-w-[34em]">Join a class and answer its questions. The ones you miss come back here a few at a time, until they stick.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/join" className="btn">Join a class</Link>
          <Link href="/signin?next=/me" className="btn-2">Sign in</Link>
          <a href="/me?sample" className="btn-2">See a sample</a>
        </div>
      </SceneHead>
      <form onSubmit={submit} className="max-w-xl pt-12">
        <label htmlFor="progress-code" className="text-lg font-semibold">Have a progress code?</label>
        <p className="mt-1 text-soft">It&apos;s on the Progress page of your other device, if you use MindStage without an account.</p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input id="progress-code" value={showCode(code)} onChange={(e) => setCode(cleanCode(e.target.value))} autoComplete="off" spellCheck={false} placeholder="ABCDE-FGHJK-LMNPQ-RSTUV" className="field min-w-0 flex-1 tabular-nums" />
          <button disabled={busy || code.length < 20} className="btn-2">{busy ? "Opening" : "Open it"}</button>
        </div>
        {error && <p className="mt-3 text-sm text-bad" role="alert">{error}</p>}
      </form>
    </>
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
    <section className="border-t border-line pt-6 text-soft">
      <h2 className="!text-xl text-ink">Your data</h2>
      <p className="mt-2 max-w-xl">
        You&apos;re not signed in, so this browser holds a private code that opens your progress. Your teachers see your name, your
        answers and which topics you revised in their own classes, never the code.
      </p>
      <p className="mt-2 max-w-xl">
        <Link href="/signin?new&next=/me" className="link">Create an account</Link> to keep your progress if this phone is lost or its browser is cleared.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {show ? (
          <><code className="rounded-lg bg-raise px-3 py-2 tabular-nums text-ink">{showCode(who.key)}</code><CopyButton text={showCode(who.key)} label="Copy code" /></>
        ) : (
          <button onClick={() => setShow(true)} className="btn-2 btn-small text-ink">Use on another device</button>
        )}
        {!sure && <button onClick={() => setSure(true)} className="min-h-11 px-2 underline underline-offset-4 hover:text-ink">Delete my progress</button>}
      </div>
      {show && <p className="mt-2">Anyone with this code can open your progress, so don&apos;t post it.</p>}
      {sure && (
        <div className="mt-4 rounded-[20px] bg-raise p-5">
          <p className="text-ink">Delete your progress for good?</p>
          <p className="mt-1">Your revision history goes, and your name comes off your class answers. This can&apos;t be undone.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <HoldButton onHeld={forget}>Hold to delete</HoldButton>
            <button onClick={() => setSure(false)} className="btn-2 btn-small text-ink">Keep it</button>
          </div>
          {error && <p className="mt-3 text-bad" role="alert">{error}</p>}
        </div>
      )}
    </section>
  );
}
