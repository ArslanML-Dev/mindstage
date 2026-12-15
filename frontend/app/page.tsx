import Link from "next/link";

const steps = [
  ["Upload your notes", "PDF, Word, text or a photo of handwritten notes."],
  ["Gemini directs the lesson", "Your notes become 4–5 visual scenes with quizzes, checked against a strict schema."],
  ["Teach it live", "Students join with a code. Every scene you show appears on their screens instantly."],
  ["Doubts answered from your notes", "Answers come only from your notes (RAG), with the sources shown."],
];

const ai = [
  ["🎬", "Lesson director", "Turns raw notes into scenes, analogies, interactive visuals and checkpoint quizzes. Bad JSON is rejected and retried."],
  ["📷", "Reads handwriting", "Photos and scanned PDFs are transcribed by Gemini, then taught and indexed like typed notes."],
  ["💬", "Doubts from your notes", "Retrieval over pgvector finds the right lines of the notes; the answer cites them and refuses to make things up."],
  ["🔁", "Explain it another way", "A student who is stuck asks for a simpler version, a real-life example or an exam-ready answer."],
  ["📊", "After-class insights", "Quiz answers, doubts and “I’m lost” taps become a short report: what landed and what to re-teach."],
];

export default function Home() {
  return (
    <div className="space-y-24 py-8">
      <section className="grid items-center gap-12 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <p className="fade-up text-sm font-semibold uppercase tracking-[0.2em] text-sky">Live classroom · notes in, lesson out</p>
          <h1 className="fade-up mt-5 font-display text-5xl font-bold leading-[1.02] tracking-tight sm:text-6xl" style={{ "--i": 1 } as React.CSSProperties}>
            Your notes, taught live on <span className="text-sky">every student&apos;s screen.</span>
          </h1>
          <p className="fade-up mt-7 max-w-2xl text-xl leading-relaxed text-mist" style={{ "--i": 2 } as React.CSSProperties}>
            Upload notes and MindStage builds a visual lesson with checkpoint quizzes, keeps every student on the same
            scene in real time, shows you who understood, and answers doubts only from your own notes.
          </p>
          <div className="fade-up mt-9 flex flex-wrap gap-3" style={{ "--i": 3 } as React.CSSProperties}>
            <Link href="/teach" className="press rounded-lg bg-sky px-7 py-3.5 text-lg font-bold text-ink hover:bg-white">
              Start a class
            </Link>
            <Link href="/join" className="press rounded-lg border-2 border-line px-7 py-3.5 text-lg font-semibold hover:border-sky">
              Join with a code
            </Link>
          </div>
        </div>
        <StagePreview />
      </section>

      <section>
        <h2 className="font-display text-2xl font-bold">How a class runs</h2>
        <ol className="mt-6 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([title, text], i) => (
            <li key={title} className="fade-up border-t-4 border-sky pt-5" style={{ "--i": i } as React.CSSProperties}>
              <div className="font-display text-sm font-bold tracking-widest text-sky">STEP {String(i + 1).padStart(2, "0")}</div>
              <h3 className="mt-2 font-display text-xl font-bold leading-snug">{title}</h3>
              <p className="mt-2 text-base leading-relaxed text-mist">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky">Where the GenAI works</p>
        <h2 className="mt-2 font-display text-3xl font-bold">Five jobs Gemini does in every class</h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ai.map(([emoji, title, text], i) => (
            <li key={title} className="fade-up card-hover rounded-2xl border border-line bg-panel p-6" style={{ "--i": i } as React.CSSProperties}>
              <span className="text-3xl" aria-hidden>{emoji}</span>
              <h3 className="mt-3 text-lg">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-mist">{text}</p>
            </li>
          ))}
          <li className="flex flex-col justify-between rounded-2xl border border-dashed border-line p-6">
            <p className="text-sm leading-relaxed text-mist">
              Every model output is validated before it reaches a student. With no API key the app still runs in a clearly labelled demo mode.
            </p>
            <Link href="/teach" className="mt-4 font-semibold text-sky hover:underline">Try it with sample notes →</Link>
          </li>
        </ul>
      </section>
    </div>
  );
}

/** A small, purely decorative animated preview of a live class (no real data). */
function StagePreview() {
  const bars = [38, 72, 18, 54];
  return (
    <div aria-hidden className="float relative hidden rounded-2xl border border-line bg-panel/80 p-6 shadow-[0_30px_80px_-30px_rgb(76_194_255/0.45)] lg:block">
      <div className="flex items-center justify-between text-xs text-mist">
        <span className="uppercase tracking-[0.25em] text-sky">Scene 2 of 4</span>
        <span className="flex items-center gap-2"><span className="live-dot h-2 w-2 rounded-full bg-good text-good" /> 28 students live</span>
      </div>
      <div className="mt-3 flex gap-1.5">{[1, 1, 0, 0].map((on, i) => <span key={i} className={`h-1 flex-1 rounded-full ${on ? "bg-sky" : "bg-line"}`} />)}</div>
      <p className="mt-5 font-display text-2xl font-bold">Green Solar Panels Inside</p>
      <svg viewBox="0 0 360 120" className="mt-4 w-full">
        {[["Sunlight", 10, 10], ["Water", 10, 70], ["Chloroplast", 130, 40], ["Glucose", 250, 10], ["Oxygen", 250, 70]].map(([l, x, y], i) => (
          <g key={l as string} className="fade-up" style={{ "--i": i + 2 } as React.CSSProperties}>
            <rect x={x as number} y={y as number} width="100" height="34" rx="8" fill="#07111f" stroke="#2b4466" />
            <text x={(x as number) + 50} y={(y as number) + 22} fill="#f4f8fd" fontSize="12" textAnchor="middle">{l}</text>
          </g>
        ))}
        {[[110, 27, 130, 57], [110, 87, 130, 57], [230, 57, 250, 27], [230, 57, 250, 87]].map(([a, b, c, d], i) => (
          <path key={i} d={`M${a},${b} L${c},${d}`} stroke="#4cc2ff" strokeWidth="1.5" className="draw" style={{ "--i": i + 4 } as React.CSSProperties} />
        ))}
      </svg>
      <div className="mt-5 rounded-xl border border-line bg-ink/60 p-4">
        <p className="text-xs text-mist">Live checkpoint · Which pigment captures light?</p>
        <svg viewBox="0 0 300 70" className="mt-2 w-full">
          {bars.map((h, i) => (
            <rect key={i} x={12 + i * 72} y={70 - h * 0.9} width="48" height={h * 0.9} rx="5"
              fill={i === 1 ? "#4cc2ff" : "#2b4466"} className="grow-y" style={{ "--i": i + 6 } as React.CSSProperties} />
          ))}
        </svg>
      </div>
      <div className="absolute -bottom-5 -left-6 rounded-xl border border-sky/40 bg-ink px-4 py-3 text-sm shadow-xl fade-up" style={{ "--i": 10 } as React.CSSProperties}>
        <span className="text-sky">✨ AI insight:</span> 9 students lost on scene 2. Re-teach chlorophyll.
      </div>
    </div>
  );
}
