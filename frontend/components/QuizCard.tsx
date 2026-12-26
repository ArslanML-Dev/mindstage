import Icon from "./Icon";
import type { MCQ } from "@/lib/api";

/** The four options. Once answered, the right one is marked and the picked one stays outlined. `answer` is null until known. */
export function Options({ options, order = [0, 1, 2, 3], picked, answer, onPick, waiting }: {
  options: string[]; order?: number[]; picked: number | null; answer: number | null; onPick: (option: number) => void; waiting?: React.ReactNode;
}) {
  return (
    <div className="mt-5 grid gap-2.5">
      {order.map((oi) => (
        <button key={oi} type="button" onClick={() => onPick(oi)} disabled={picked !== null} className={`option ${answer === oi ? "right" : ""} ${picked === oi ? "picked" : ""}`}>
          <span className="flex-1">{options[oi]}</span>
          {answer === oi && <><Icon name="yes" /><span className="sr-only">Right answer</span></>}
          {picked === oi && answer !== null && answer !== oi && <><Icon name="close" /><span className="sr-only">Your answer</span></>}
          {picked === oi && answer === null && waiting}
        </button>
      ))}
    </div>
  );
}

/** One revision question: pick an option, see which was right, then whatever the page wants to say about it. */
export default function QuizCard({ topic, q, order, picked, onPick, said, children }: {
  topic: string; q: MCQ; order: number[]; picked: number | null; onPick: (option: number) => void; said?: React.HTMLAttributes<HTMLElement>; children: React.ReactNode;
}) {
  return (
    <section>
      <div {...said}>
      <p className="mb-2 text-soft">{topic}</p>
      <h2 className="focus-in !text-[clamp(1.4rem,2vw,1.8rem)] !leading-tight !tracking-tight">{q.question}</h2>
      <Options options={q.options} order={order} picked={picked} answer={picked === null ? null : q.answer_index} onPick={onPick} />
      </div>
      {picked !== null && <div className="rise mt-5 space-y-4" role="status">{children}</div>}
    </section>
  );
}
