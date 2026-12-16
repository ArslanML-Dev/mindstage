"use client";
import Link from "next/link";
import { use } from "react";
import { useLesson } from "@/lib/useLesson";

/** A printable one-page handout: the story of each scene, the summary, a quiz and its answer key. */
export default function Handout({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const { data, error } = useLesson(code);
  if (error) return <p className="mt-20 text-center text-mist">{error}</p>;
  if (!data) return <p className="mt-20 text-center text-mist">Preparing the handout…</p>;
  const { lesson } = data;
  const questions = lesson.scenes.flatMap((s) => s.mcqs);

  return (
    <div className="handout mx-auto max-w-3xl space-y-8">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href={`/class/${code}`} className="text-sm text-mist hover:text-white">← Back to class</Link>
        <button onClick={() => window.print()} className="press rounded-full bg-sky px-5 py-2 font-semibold text-ink hover:bg-white">
          🖨 Print or save as PDF
        </button>
      </div>

      <header className="border-b border-line pb-4">
        <p className="text-xs uppercase tracking-[0.25em] text-sky">MindStage handout · class {code}</p>
        <h1 className="mt-1 font-display text-4xl">{lesson.topic}</h1>
      </header>

      <section className="space-y-5">
        {lesson.scenes.map((s, i) => (
          <article key={i} className="break-inside-avoid">
            <h2 className="text-xl">{i + 1}. {s.title}</h2>
            <p className="mt-1 leading-relaxed">{s.story}</p>
            {s.analogy && <p className="mt-1 italic text-mist">Think of it like this: {s.analogy}</p>}
          </article>
        ))}
      </section>

      <section className="break-inside-avoid rounded-xl border border-line p-5">
        <h2 className="text-xl">Key points</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">{lesson.summary_notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
      </section>

      <section>
        <h2 className="text-xl">Check yourself</h2>
        <ol className="mt-3 list-decimal space-y-4 pl-5">
          {questions.map((q, i) => (
            <li key={i} className="break-inside-avoid">
              <p>{q.question}</p>
              <p className="mt-1 grid grid-cols-2 gap-x-6 text-sm text-mist">
                {q.options.map((o, oi) => <span key={oi}>({"abcd"[oi]}) {o}</span>)}
              </p>
            </li>
          ))}
        </ol>
        <p className="mt-6 border-t border-dashed border-line pt-3 text-sm text-mist">
          Answers: {questions.map((q, i) => `${i + 1}-${"abcd"[q.answer_index]}`).join("  ·  ")}
        </p>
      </section>
    </div>
  );
}
