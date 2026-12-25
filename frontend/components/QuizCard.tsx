import type { MCQ } from "@/lib/api";

/** One revision question: pick an option, see which was right, then whatever the page wants to say about it. */
export default function QuizCard({ eyebrow, q, order, picked, onPick, children }: {
  eyebrow: string; q: MCQ; order: number[]; picked: number | null; onPick: (option: number) => void; children: React.ReactNode;
}) {
  const revealed = picked !== null;
  return (
    <section className="scene-in rounded-2xl border border-line bg-panel p-6">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-2 text-2xl leading-snug">{q.question}</h2>
      <div className="mt-5 grid gap-2">
        {order.map((oi, pos) => {
          const tone = !revealed ? "border-line hover:border-spot hover:bg-spot/5"
            : oi === q.answer_index ? "border-good bg-good/10"
            : oi === picked ? "border-red-400 bg-red-400/10" : "border-line opacity-50";
          return (
            <button key={oi} onClick={() => onPick(oi)} disabled={revealed}
              className={`press flex items-center gap-3 rounded-lg border px-4 py-3 text-left ${tone}`}>
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-line text-xs font-bold">{"ABCD"[pos]}</span>
              {q.options[oi]}
            </button>
          );
        })}
      </div>
      {revealed && <div className="fade-up mt-4 space-y-3" role="status">{children}</div>}
    </section>
  );
}
