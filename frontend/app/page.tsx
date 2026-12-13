import Link from "next/link";

const steps = [
  ["Upload your notes", "PDF, Word, text or a photo of handwritten notes."],
  ["Gemini directs the lesson", "Your notes become 4–5 visual scenes with quizzes, checked against a strict schema."],
  ["Teach it live", "Students join with a code. Every scene you show appears on their screens instantly."],
  ["Doubts answered from your notes", "Answers come only from your notes (RAG), with the sources shown."],
];

export default function Home() {
  return (
    <div className="space-y-20 py-8">
      <section className="max-w-4xl">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky">Live classroom · notes in, lesson out</p>
        <h1 className="mt-5 font-display text-5xl font-bold leading-[1.02] tracking-tight sm:text-7xl">
          Your notes, taught live on <span className="text-sky">every student&apos;s screen.</span>
        </h1>
        <p className="mt-7 max-w-2xl text-xl leading-relaxed text-mist">
          Upload notes and MindStage builds a visual lesson with checkpoint quizzes, keeps every student on the same
          scene in real time, shows you who understood, and answers doubts only from your own notes.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href="/teach" className="rounded-lg bg-sky px-7 py-3.5 text-lg font-bold text-ink hover:bg-white">
            Start a class
          </Link>
          <Link href="/join" className="rounded-lg border-2 border-line px-7 py-3.5 text-lg font-semibold hover:border-sky">
            Join with a code
          </Link>
        </div>
      </section>
      <section>
        <h2 className="font-display text-2xl font-bold">How a class runs</h2>
        <ol className="mt-6 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([title, text], i) => (
            <li key={title} className="border-t-4 border-sky pt-5">
              <div className="font-display text-sm font-bold tracking-widest text-sky">STEP {String(i + 1).padStart(2, "0")}</div>
              <h3 className="mt-2 font-display text-xl font-bold leading-snug">{title}</h3>
              <p className="mt-2 text-base leading-relaxed text-mist">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
