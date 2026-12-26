"use client";
import Link from "next/link";
import { use, useEffect, useMemo, useState } from "react";
import { BOX_DAYS, cardsOf, dueCards, grade, loadDeck, nextDueText, saveDeck, shuffledOrder, type Card, type Deck } from "@/lib/revise";
import QuizCard from "@/components/QuizCard";
import TopicPicture from "@/components/TopicPicture";
import LanguagePicker from "@/components/LanguagePicker";
import Spinner from "@/components/Spinner";
import { api, type MCQ } from "@/lib/api";
import { inLang, useSaid } from "@/lib/language";
import { answerReview } from "@/lib/later";
import { useAccount } from "@/lib/account";
import { currentName, existingKey } from "@/lib/student";
import { useLesson } from "@/lib/useLesson";

/**
 * Self-paced revision. Every checkpoint question becomes a card; a wrong card comes back later in the same
 * session and again tomorrow, a right one waits longer each time (Leitner boxes: 0, 1, 3, 7, 16 days).
 */
export default function Revise({ params }: { params: Promise<{ code: string }> }) {
  const account = useAccount();
  const { code } = use(params);
  const { data, error } = useLesson(code);
  const [deck, setDeck] = useState<Deck>({});
  const [queue, setQueue] = useState<Card[] | null>(null);
  const [order, setOrder] = useState<number[]>([0, 1, 2, 3]);
  const [picked, setPicked] = useState<number | null>(null);
  const [done, setDone] = useState(0);
  const [extra, setExtra] = useState<Card[]>([]);
  const [challengeMsg, setChallengeMsg] = useState("");
  const [loadingChallenge, setLoadingChallenge] = useState(false);
  const [unsaved, setUnsaved] = useState<"" | "later" | "lost">("");
  const lesson = data?.lesson, { want, setWant, lang, lesson: shown, busy } = useSaid(code, data);
  const cards = useMemo(() => (lesson ? [...cardsOf(lesson), ...extra] : []), [lesson, extra]);

  useEffect(() => {
    if (!lesson) return;
    const d = loadDeck(code, lesson.topic);
    setDeck(d);
    setQueue(dueCards(cardsOf(lesson), d));
    setOrder(shuffledOrder(4));
  }, [code, lesson]);

  async function startChallenge() {
    setLoadingChallenge(true);
    setChallengeMsg("");
    try {
      const out = await api<{ engine: string; questions: MCQ[] }>(`/api/classrooms/${code}/challenge`, { method: "POST", timeoutMs: 120_000 });
      const fresh = out.questions.map((mcq, i) => ({ id: `challenge-${i}`, scene: -1, q: i, mcq }));
      setExtra(fresh);
      setQueue((q) => [...fresh, ...(q ?? [])]);
      setOrder(shuffledOrder(4));
      setPicked(null);
    } catch (e) {
      setChallengeMsg((e as Error).message);
    } finally {
      setLoadingChallenge(false);
    }
  }

  if (error) return <p className="mt-20 text-center text-soft">{error} <Link href={`/class/${code}`} className="link">Back to class</Link></p>;
  if (!lesson || !shown || !queue) return <div className="grid gap-10 py-10 md:grid-cols-2" role="status" aria-label="Opening your questions"><div className="shimmer aspect-square" /><div className="shimmer h-72 self-center" /></div>;

  const mastered = cards.filter((c) => (deck[c.id]?.box ?? 0) >= 3).length;
  const card = queue[0];
  const mcqOf = (c: Card) => c.mcq ?? shown.scenes[c.scene].mcqs[c.q];

  function choose(oi: number) {
    if (picked !== null || !card || !lesson) return;
    setPicked(oi);
    const correct = oi === mcqOf(card).answer_index;
    const next = { ...deck, [card.id]: grade(deck[card.id], correct) };
    setDeck(next);
    saveDeck(code, lesson.topic, next);
    // Students who joined a class also have it counted in My progress. Challenge cards aren't part of the lesson.
    const name = currentName(), key = existingKey(name);
    if ((account || key) && data && !card.mcq) {
      answerReview(code, key, { student: account?.name || name, lesson_id: data.lesson_id, scene: card.scene, question: card.q, choice: oi })
        .then((how) => { if (how !== "sent") setUnsaved(how); });
    }
  }

  function nextCard() {
    if (!card || !lesson || picked === null) return;
    const wrong = picked !== mcqOf(card).answer_index;
    const rest = queue!.slice(1);
    // A missed card returns after two others (or at the end), while the mistake is still fresh.
    if (wrong) rest.splice(Math.min(2, rest.length), 0, card);
    setQueue(rest);
    setPicked(null);
    setOrder(shuffledOrder(4));
    setDone(done + 1);
  }

  const sc = card && !card.mcq ? shown.scenes[card.scene] : null, words = inLang(card?.mcq ? "en" : lang);
  const q = card && mcqOf(card);
  const right = !!q && picked === q.answer_index;
  const known = cards.length ? mastered / cards.length : 0;

  return (
    <div className="pb-8">
      <div className="flex flex-wrap items-center justify-between gap-x-5 text-soft">
        <p>Revising {lesson.topic}. You know <b className="text-ink tabular-nums">{mastered} of {cards.length}</b></p>
        <span className="flex items-center gap-3"><LanguagePicker value={want} onChange={setWant} busy={busy} /><Link href={`/class/${code}`} className="link inline-block py-2.5">Back to the class</Link></span>
      </div>

      {card && q ? (
        <div className="mt-4 grid items-center gap-6 md:grid-cols-2 md:gap-20">
          <TopicPicture key={done} name={sc ? lesson.scenes[card.scene].title : lesson.topic} visual={sc?.visual} start={0.2} clarity={right ? 1 : 0.35} count={4200} className="max-md:mx-auto max-md:max-w-[min(240px,60vw)]" />
          <QuizCard key={`${card.id}-${done}`} topic={sc ? sc.title : "A harder question"} q={q} order={order} picked={picked} onPick={choose} said={words}>
            <p><b className="block text-[1.2rem]">{right ? "That's right" : "Not this time"}</b><span {...words}>{q.why}</span></p>
            {!right && sc?.analogy && <p className="text-soft" {...words}>{sc.analogy}</p>}
            <p className="text-soft">{right ? `It comes back in ${BOX_DAYS[deck[card.id].box]} day${BOX_DAYS[deck[card.id].box] === 1 ? "" : "s"}.` : "You'll see it again in a moment."}</p>
            <button onClick={nextCard} autoFocus className="btn">Next question</button>
          </QuizCard>
        </div>
      ) : (
        <div className="mt-4 grid items-center gap-6 md:grid-cols-2 md:gap-20">
          <TopicPicture name={lesson.scenes[0].title} visual={lesson.scenes[0].visual} start={0.2} clarity={Math.max(0.6, known)} count={4200} className="max-md:mx-auto max-md:max-w-[300px]" />
          <div>
            <h1>All done for now</h1>
            <p className="lead mt-4">
              {nextDueText(deck, cards) ? `Your next questions come back ${nextDueText(deck, cards)}.` : "Every question is answered."}
              {" "}Coming back after a gap is what makes it stick.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button onClick={() => { setQueue([...cards]); setDone(0); }} className="btn">Go through them all again</button>
              <Link href={`/class/${code}/story`} className="btn-2">Hear it as a story</Link>
            </div>
          </div>
        </div>
      )}

      <div className="mt-14 space-y-3 border-t border-line pt-6 text-soft">
        {!extra.length && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <button onClick={startChallenge} disabled={loadingChallenge} className="btn-2 text-ink">{loadingChallenge ? <><Spinner /> Writing new questions</> : "Give me harder questions"}</button>
            <p>Four new ones, written from your teacher&apos;s notes.</p>
            {challengeMsg && <p className="w-full text-warn" role="status">{challengeMsg}</p>}
          </div>
        )}
        {unsaved && <p className={unsaved === "lost" ? "text-warn" : ""} role="status">{unsaved === "lost" ? "Some answers couldn't reach the server, so they won't show in your progress." : "No connection. Your answers are kept on this device and sent when it's back."}</p>}
        <p>If you joined this class, your teacher can see which topics you revised. <Link href="/me" className="link">See all your progress</Link></p>
      </div>
    </div>
  );
}
