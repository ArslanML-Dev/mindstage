import { ApiError, sendReview } from "./api";

/** Revision answers given without internet wait here and are sent, in order, when it is back. */
const KEY = "mindstage-later", MOST = 300;
type Waiting = Parameters<typeof sendReview>;
const read = (): Waiting[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
const write = (list: Waiting[]) => { try { localStorage.setItem(KEY, JSON.stringify(list.slice(-MOST))); return true; } catch { return false; } };

/** Sends one answer now, or keeps it for later. False only when it could be neither sent nor kept. */
export async function answerReview(...answer: Waiting): Promise<"sent" | "later" | "lost"> {
  if (navigator.onLine && !read().length) {
    try { await sendReview(...answer); return "sent"; } catch (e) { if (e instanceof ApiError) return "lost"; }
  }
  const kept = write([...read(), answer]);
  void sendWaiting();
  return kept ? "later" : "lost";
}

let sending = false;
export async function sendWaiting() {
  if (sending || !navigator.onLine) return;
  sending = true;
  try {
    for (let next = read()[0]; next; next = read()[0]) {
      try { await sendReview(...next); } catch (e) { if (!(e instanceof ApiError) || e.status === 429 || e.status >= 500) break; } // an answer the server refuses is not asked again
      write(read().slice(1));
    }
  } finally { sending = false; }
}
