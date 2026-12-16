"use client";
import Link from "next/link";
import { use, useEffect, useMemo, useState } from "react";
import { BOX_DAYS, cardsOf, dueCards, grade, loadDeck, nextDueText, saveDeck, shuffledOrder, type Card, type Deck } from "@/lib/revise";
import { api, type MCQ } from "@/lib/api";
import { useLesson } from "@/lib/useLesson";

/**
 * Self-paced revision. Every checkpoint question becomes a card; a wrong card comes back later in the same
 * session and again tomorrow, a right one waits longer each time (Leitner boxes: 0, 1, 3, 7, 16 days).
 */
export default function Revise({ params }: { params: Promise<{ code: string }> }) {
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
  const lesson = data?.lesson;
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

  if (error) return <p className="mt-20 text-center text-mist">{error} <Link href={`/class/${code}`} className="text-spot underline">Back to class</Link></p>;
  if (!lesson || !queue) return <p className="mt-20 text-center text-mist">Loading your revision deck…</p>;

  const mastered = cards.filter((c) => (deck[c.id]?.box ?? 0) >= 3).length;
  const card = queue[0];
  const mcqOf = (c: Card) => c.mcq ?? lesson.scenes[c.scene].mcqs[c.q];

  function choose(oi: number) {
    if (picked !== null || !card || !lesson) return;
    setPicked(oi);
    const correct = oi === mcqOf(card).answer_index;
    const next = { ...deck, [card.id]: grade(deck[card.id], correct) };
    setDeck(next);
    saveDeck(code, lesson.topic, next);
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

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-mist">
        <p>🧠 Revise · {lesson.topic}</p>
        <Link href={`/class/${code}`} className="hover:text-paper">← Back to class</Link>
      </div>

      <div className="rounded-2xl border border-line bg-panel/60 p-4">
        <div className="flex justify-between text-sm">
          <span>Mastered <b className="text-paper">{mastered}</b> of {cards.length}</span>
          <span className="text-mist">{done} answered this session</span>
        </div>
        <div className="mt-2 flex gap-1" aria-hidden>
          {cards.map((c) => (
            <span key={c.id} className={`h-1.5 flex-1 rounded-full ${(deck[c.id]?.box ?? 0) >= 3 ? "bg-good" : deck[c.id] ? "bg-spot" : "bg-line"}`} />
          ))}
        </div>
      </div>

      {card ? (() => {
        const sc = card.mcq ? null : lesson.scenes[card.scene];
        const q = mcqOf(card);
        const revealed = picked !== null;
        return (
          <section key={`${card.id}-${done}`} className="scene-in rounded-2xl border border-line bg-panel p-6">
            <p className="eyebrow">{sc ? `Scene ${card.scene + 1} · ${sc.title}` : "✦ AI challenge round"}</p>
            <h2 className="mt-2 text-2xl leading-snug">{q.question}</h2>
            <div className="mt-5 grid gap-2">
              {order.map((oi, pos) => {
                const tone = !revealed ? "border-line hover:border-spot hover:bg-spot/5"
                  : oi === q.answer_index ? "border-good bg-good/10"
                  : oi === picked ? "border-red-400 bg-red-400/10" : "border-line opacity-50";
                return (
                  <button key={oi} onClick={() => choose(oi)} disabled={revealed}
                    className={`press flex items-center gap-3 rounded-lg border px-4 py-3 text-left ${tone}`}>
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-line text-xs font-bold">{"ABCD"[pos]}</span>
                    {q.options[oi]}
                  </button>
                );
              })}
            </div>
            {revealed && (
              <div className="fade-up mt-4 space-y-3">
                <p className={picked === q.answer_index ? "text-good" : "text-mist"}>
                  {picked === q.answer_index
                    ? `Right. This card comes back in ${BOX_DAYS[deck[card.id].box]} day${BOX_DAYS[deck[card.id].box] === 1 ? "" : "s"}.`
                    : "Not this time. You'll see it again in a moment."}{" "}{q.why}
                </p>
                {picked !== q.answer_index && sc?.analogy && (
                  <p className="border-l-2 border-spot pl-3 text-sm italic text-mist">Hint from the lesson: {sc.analogy}</p>
                )}
                <button onClick={nextCard} autoFocus className="press rounded-full bg-spot px-5 py-2 font-semibold text-ink hover:bg-paper">
                  Next card →
                </button>
              </div>
            )}
          </section>
        );
      })() : (
        <section className="scene-in rounded-2xl border border-line bg-panel p-8 text-center">
          <p className="font-display text-3xl">All caught up 🎉</p>
          <p className="mt-2 text-mist">
            {nextDueText(deck, cards) ? `Your next cards are due ${nextDueText(deck, cards)}.` : "Every card is done for now."}
            {" "}Coming back after a gap is what makes it stick.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link href={`/class/${code}/story`} className="press rounded-full border border-line px-4 py-2 hover:border-spot">▶ Replay the story</Link>
            <button onClick={() => { setQueue([...cards]); setDone(0); }} className="press rounded-full border border-line px-4 py-2 hover:border-spot">
              Practise all again
            </button>
          </div>
        </section>
      )}
      {!extra.length && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-line p-4">
          <button onClick={startChallenge} disabled={loadingChallenge}
            className="press rounded-full border border-spot px-4 py-2 text-sm text-spot hover:bg-spot hover:text-ink disabled:opacity-50">
            {loadingChallenge ? "Writing new questions…" : "✦ Challenge round"}
          </button>
          <p className="text-sm text-mist">Four new, harder questions written by Gemini from your teacher&apos;s notes.</p>
          {challengeMsg && <p className="w-full text-sm text-warn" role="status">{challengeMsg}</p>}
        </div>
      )}
      <p className="text-xs text-mist">Progress is saved in this browser. Nothing here is sent to your teacher.</p>
    </div>
  );
}
