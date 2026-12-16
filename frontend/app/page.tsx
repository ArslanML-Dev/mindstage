import Link from "next/link";
import StageShow from "@/components/StageShow";

/** The cast: every job the AI plays in a class, written like a theatre programme. */
const CAST = [
  ["The Director", "Gemini", "Turns raw notes into scenes, analogies, visuals and checkpoint quizzes. Output that breaks the schema is sent back for another take."],
  ["The Scribe", "Gemini vision", "Reads photos of handwritten notes and scanned PDFs, so a page from a notebook can be taught and searched."],
  ["The Prompter", "Gemini", "Whispers a cue card to the teacher for every scene: what to say, what to ask the room, which mistake to watch for."],
  ["The Understudy", "RAG over your notes", "Answers doubts only from the teacher's notes, with the passages shown, and re-explains a scene simpler, with an example, or exam-style."],
  ["The Stage Manager", "Autopilot", "Moves the class on by itself, and holds the scene when too many students tap “I'm lost”."],
  ["The Critic", "Gemini", "After the show, reads quiz answers, doubts and lost taps and writes what landed and what to re-teach."],
  ["The Narrator", "Your browser's voice", "Replays the lesson as a story in English or Hindi, for anyone who missed it."],
  ["The Coach", "Spaced revision", "Turns the quiz into flashcards that return after 1, 3, 7 and 16 days, plus an AI challenge round."],
];

const RUN = [
  ["Bring your notes", "Type, paste, upload a PDF or Word file, or take a photo of the notebook."],
  ["Open the house", "Students join with a six-letter code. No app, no sign-up."],
  ["Perform", "Every scene you show appears on every phone at once. Answers and “I'm lost” come back live."],
  ["Encore", "The class replays it as a story and revises it until it sticks."],
];

export default function Home() {
  return (
    <div className="space-y-28 py-6">
      <section className="grid items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="fade-up eyebrow">Tonight&apos;s class · now showing</p>
          <h1 className="fade-up mt-5 font-display text-5xl leading-[0.98] sm:text-7xl" style={{ "--i": 1 } as React.CSSProperties}>
            Every class is a <em className="text-spot">performance.</em>
          </h1>
          <p className="fade-up mt-7 max-w-xl text-lg leading-relaxed text-mist" style={{ "--i": 2 } as React.CSSProperties}>
            A teacher brings their notes. MindStage stages them as a short visual lesson, plays it live on every
            student&apos;s phone, shows who is lost while it happens, and keeps teaching after the bell.
          </p>
          <div className="fade-up mt-9 flex flex-wrap items-center gap-4" style={{ "--i": 3 } as React.CSSProperties}>
            <Link href="/teach" className="press rounded-full bg-spot px-7 py-3.5 text-lg font-semibold text-ink shadow-[0_10px_40px_-10px_rgb(242_181_68/0.7)] hover:bg-paper">
              Raise the curtain
            </Link>
            <Link href="/join" className="ticket press px-6 py-3 font-mono text-sm tracking-widest hover:-rotate-1">
              🎟 JOIN WITH A CODE
            </Link>
          </div>
        </div>
        <StageShow />
      </section>

      <section>
        <p className="eyebrow">Running order</p>
        <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {RUN.map(([title, text], i) => (
            <li key={title} className="fade-up group relative border-l border-line pl-5" style={{ "--i": i } as React.CSSProperties}>
              <span className="font-display text-6xl italic leading-none text-line transition-colors group-hover:text-spot">{i + 1}</span>
              <h3 className="mt-2 text-2xl">{title}</h3>
              <p className="mt-2 leading-relaxed text-mist">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="playbill relative overflow-hidden rounded-sm px-6 py-12 shadow-[0_30px_80px_-40px_rgb(0_0_0/0.9)] sm:px-14">
        <div className="pointer-events-none absolute inset-3 border border-[#24161a]/30" aria-hidden />
        <div className="text-center">
          <p className="font-mono text-xs tracking-[0.3em] text-curtain">THE PROGRAMME</p>
          <h2 className="mt-3 text-4xl sm:text-5xl">The cast of every class</h2>
          <p className="mx-auto mt-3 max-w-xl text-[#5b4a45]">Eight parts. Five are played by AI, and every line they speak is validated before a student sees it.</p>
        </div>
        <dl className="mx-auto mt-10 grid max-w-5xl gap-x-12 gap-y-7 md:grid-cols-2">
          {CAST.map(([role, actor, text], i) => (
            <div key={role} className="fade-up" style={{ "--i": i } as React.CSSProperties}>
              <dt className="flex items-baseline gap-2">
                <span className="font-display text-xl italic">{role}</span>
                <span className="mb-1 flex-1 border-b border-dotted border-[#24161a]/40" aria-hidden />
                <span className="font-mono text-xs uppercase tracking-wider text-curtain">{actor}</span>
              </dt>
              <dd className="mt-1.5 text-[15px] leading-relaxed text-[#4a3a36]">{text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-10 text-center font-mono text-[11px] tracking-wider text-[#7a6660]">
          NO API KEY? THE SHOW STILL GOES ON IN A CLEARLY LABELLED DEMO MODE.
        </p>
      </section>

      <section className="grid items-center gap-8 rounded-3xl border border-line bg-panel/60 p-8 sm:p-12 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="eyebrow">Why bother</p>
          <h2 className="mt-3 text-3xl sm:text-4xl">Students in lecture-only courses were <em className="text-spot">1.5×</em> more likely to fail.</h2>
          <p className="mt-4 max-w-2xl leading-relaxed text-mist">
            A meta-analysis of 225 studies found 34% failed under traditional lecturing against 22% with active learning
            (<a className="underline decoration-line underline-offset-4 hover:text-paper" href="https://doi.org/10.1073/pnas.1319030111">Freeman et al., PNAS 2014</a>).
            MindStage gives an ordinary class checkpoints, live feedback and spaced revision without asking the teacher to redesign anything.
          </p>
        </div>
        <div className="flex flex-col gap-3 lg:items-end">
          <Link href="/teach" className="press rounded-full bg-spot px-7 py-3.5 text-center text-lg font-semibold text-ink hover:bg-paper">
            Stage your first class →
          </Link>
          <p className="text-sm text-mist">Takes a minute. Try the sample notes.</p>
        </div>
      </section>
    </div>
  );
}
