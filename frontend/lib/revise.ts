import type { Lesson, MCQ } from "./api";

/**
 * Spaced revision with Leitner boxes. A card moves up a box when answered right and back to box 0 when
 * wrong; higher boxes come back after longer gaps. Progress is kept per class in this browser.
 */
export const BOX_DAYS = [0, 1, 3, 7, 16];
const DAY = 24 * 60 * 60 * 1000;

/** A flashcard: one of the lesson's own questions, or (with `mcq`) an AI challenge-round question. */
export type Card = { id: string; scene: number; q: number; mcq?: MCQ };
export type CardState = { box: number; due: number; seen: number; right: number };
export type Deck = Record<string, CardState>;

export const cardsOf = (lesson: Lesson): Card[] =>
  lesson.scenes.flatMap((s, scene) => s.mcqs.map((_, q) => ({ id: `${scene}-${q}`, scene, q })));

const key = (code: string, topic: string) => `mindstage-revise-${code}-${topic}`;

export function loadDeck(code: string, topic: string): Deck {
  try { return JSON.parse(localStorage.getItem(key(code, topic)) || "{}"); } catch { return {}; }
}

export function saveDeck(code: string, topic: string, deck: Deck) {
  localStorage.setItem(key(code, topic), JSON.stringify(deck));
}

/**
 * New state for a card after one answer, by the same rule the server uses (backend/app/progress.py): right first
 * time starts in box 1, right when due moves up one, right too early changes nothing, wrong goes back to box 0.
 */
export function grade(prev: CardState | undefined, correct: boolean, now = Date.now()): CardState {
  const early = correct && !!prev && now < prev.due;
  const box = !correct ? 0 : !prev ? 1 : early ? prev.box : Math.min(prev.box + 1, BOX_DAYS.length - 1);
  return { box, due: early ? prev.due : now + BOX_DAYS[box] * DAY, seen: (prev?.seen ?? 0) + 1, right: (prev?.right ?? 0) + (correct ? 1 : 0) };
}

/** Cards due now: never seen, or past their due time. Lower boxes (shakier cards) first. */
export function dueCards(cards: Card[], deck: Deck, now = Date.now()): Card[] {
  return cards.filter((c) => !deck[c.id] || deck[c.id].due <= now)
    .sort((a, b) => (deck[a.id]?.box ?? -1) - (deck[b.id]?.box ?? -1));
}

/** Shuffle option order so a student learns the answer, not its position. Returns the new order of indexes. */
export function shuffledOrder(n: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function nextDueText(deck: Deck, cards: Card[], now = Date.now()): string {
  const later = cards.map((c) => deck[c.id]?.due ?? now).filter((d) => d > now);
  if (!later.length) return "";
  const days = Math.ceil((Math.min(...later) - now) / DAY);
  return days <= 1 ? "tomorrow" : `in ${days} days`;
}
