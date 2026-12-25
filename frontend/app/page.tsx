import Link from "next/link";
import ScrollStage, { RevealOnScroll } from "@/components/ScrollStage";
import StageShow from "@/components/StageShow";
import Visual from "@/components/Visual";
import type { Visual as V } from "@/lib/api";

/** The cast: every job the AI plays in a class, written like a theatre programme. */
const CAST = [
  ["The Playwright", "Gemini", "Give it only a topic and it writes accurate, syllabus-level notes and a lesson from them. Facts it isn't sure of never become charts."],
  ["The Director", "Gemini", "Turns notes into scenes, analogies and the right picture for each idea: a cycle, a comparison, a timeline or a live slider."],
  ["The Scribe", "Gemini vision", "Reads photos of handwritten notes and scanned PDFs, so a page from a notebook can be taught and searched."],
  ["The Oracle", "Voice + RAG", "Anyone in the room can ask the board out loud. It answers from today's notes and shows the passages it used."],
  ["The Prompter", "Gemini", "Whispers a cue card to the teacher for every scene: what to say, what to ask the room, which mistake to watch for."],
  ["The Narrator", "Your browser's voice", "Reads any scene aloud on the board, and replays the whole lesson as a story in English or Hindi."],
  ["The Stage Manager", "Autopilot", "In an online class, moves on by itself and holds the scene when too many students tap “I'm lost”."],
  ["The Coach", "Spaced revision", "Turns each student's own mistakes into a short daily plan. Questions return after 1, 3, 7 and 16 days until they stick."],
];

const SAMPLES: { name: string; use: string; v: V }[] = [
  { name: "Compare", use: "for contrasts", v: { type: "compare",
    left: { title: "Mitosis", points: ["Two identical cells", "Growth and repair"] },
    right: { title: "Meiosis", points: ["Four different cells", "Makes gametes"] } } },
  { name: "Slider", use: "for formulas you can feel", v: { type: "slider", label: "Speed", unit: " m/s", min: 0, max: 30,
    value: 12, formula: "0.5*70*x*x/1000", result_label: "Kinetic energy of a 70 kg runner", result_unit: " kJ" } },
  { name: "Timeline", use: "for sequences", v: { type: "timeline", events: [
    { when: "Fetch", label: "Read the next instruction" }, { when: "Decode", label: "Work out what it means" },
    { when: "Execute", label: "Do it in the ALU" }] } },
  { name: "Chart", use: "for real numbers", v: { type: "chart", chart_type: "bar", title: "Students failing (Freeman 2014)",
    labels: ["Lecture only", "Active learning"], values: [34, 22], unit: "%" } },
];

export default function Home() {
  return (
    <div className="space-y-28 py-6">
      <section className="grid items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="fade-up eyebrow">Tonight&apos;s class · now showing</p>
          <h1 className="fade-up mt-5 font-display text-5xl leading-[0.98] sm:text-7xl" style={{ "--i": 1 } as React.CSSProperties}>
            Every class is a <em className="gilded pr-2">performance.</em>
          </h1>
          <p className="fade-up mt-7 max-w-xl text-lg leading-relaxed text-mist" style={{ "--i": 2 } as React.CSSProperties}>
            Name a topic, or bring your notes. MindStage writes the notes, draws every idea as a picture, and
            stages it on your classroom smartboard. Teaching online? Students can follow on their own screens too.
          </p>
          <div className="fade-up mt-9 flex flex-wrap items-center gap-4" style={{ "--i": 3 } as React.CSSProperties}>
            <Link href="/board" className="press rounded-full bg-spot px-7 py-3.5 text-lg font-semibold text-ink shadow-[0_10px_40px_-10px_rgb(242_181_68/0.7)] hover:bg-paper">
              Present a topic
            </Link>
            <Link href="/teach" className="press rounded-full border border-line px-6 py-3.5 font-semibold hover:border-spot">
              Live class online
            </Link>
            <Link href="/join" className="ticket press px-5 py-3 font-mono text-sm tracking-widest hover:-rotate-1">
              🎟 JOIN
            </Link>
          </div>
        </div>
        <StageShow />
      </section>

      <RevealOnScroll />
      <ScrollStage />

      <section>
        <div data-reveal className="reveal text-center">
          <p className="eyebrow">Seven ways to see an idea</p>
          <h2 className="mt-3 text-4xl sm:text-5xl">Theory, <em className="gilded pr-1">made visible.</em></h2>
          <p className="mx-auto mt-3 max-w-xl text-mist">The AI picks the picture that fits each idea. These are live: drag, hover, tap.</p>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {SAMPLES.map((s, i) => (
            <figure key={s.name} data-reveal className="reveal rounded-3xl border border-line bg-panel/60 p-6"
              style={{ transitionDelay: `${(i % 2) * 120}ms` }}>
              <figcaption className="mb-5 flex items-baseline justify-between">
                <span className="font-display text-2xl italic">{s.name}</span>
                <span className="font-mono text-xs uppercase tracking-wider text-mist">{s.use}</span>
              </figcaption>
              <Visual v={s.v} />
            </figure>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-mist">Plus cycles, flowcharts and key facts. Every one is checked against a schema before it reaches the board.</p>
      </section>

      <section>
        <div data-reveal className="reveal max-w-2xl">
          <h2 className="text-4xl sm:text-5xl">After the bell, <em className="gilded pr-1">the work goes on.</em></h2>
          <p className="mt-4 text-lg text-mist">In a live class, every checkpoint answer has somewhere to go.</p>
        </div>
        <div data-reveal className="reveal mt-10 grid gap-px overflow-hidden rounded-3xl border border-line bg-line lg:grid-cols-2">
          <div className="flex flex-col items-start bg-panel p-8 sm:p-10">
            <h3 className="text-2xl sm:text-3xl">Students get a plan made of their own mistakes</h3>
            <p className="mt-3 flex-1 leading-relaxed text-mist">What they missed, and scenes they marked as lost, come back as a few questions a day. They can watch each lesson&apos;s score climb.</p>
            <a href="/me?sample" className="press mt-7 rounded-full border border-spot px-6 py-3 font-semibold text-spot hover:bg-spot hover:text-ink">See a student&apos;s plan</a>
          </div>
          <div className="flex flex-col items-start bg-panel p-8 sm:p-10">
            <h3 className="text-2xl sm:text-3xl">Teachers see what to teach again, and who needs them</h3>
            <p className="mt-3 flex-1 leading-relaxed text-mist">Weak topics line up across every class they teach. One tap puts the weakest one back on the board.</p>
            <a href="/teach/overview?sample" className="press mt-7 rounded-full border border-spot px-6 py-3 font-semibold text-spot hover:bg-spot hover:text-ink">See a class report</a>
          </div>
        </div>
      </section>

      <section data-reveal className="reveal playbill relative overflow-hidden rounded-sm px-6 py-12 shadow-[0_30px_80px_-40px_rgb(0_0_0/0.9)] sm:px-14">
        <div className="pointer-events-none absolute inset-3 border border-[#24161a]/30" aria-hidden />
        <div className="text-center">
          <p className="font-mono text-xs tracking-[0.3em] text-curtain">THE PROGRAMME</p>
          <h2 className="mt-3 text-4xl sm:text-5xl">The cast of every class</h2>
          <p className="mx-auto mt-3 max-w-xl text-[#5b4a45]">Eight parts. Six are played by AI, and every line they speak is validated before the class sees it.</p>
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
            MindStage gives an ordinary class pictures, questions and revision without asking the teacher to redesign anything.
          </p>
        </div>
        <div className="flex flex-col gap-3 lg:items-end">
          <Link href="/board" className="press rounded-full bg-spot px-7 py-3.5 text-center text-lg font-semibold text-ink hover:bg-paper">
            Stage your first class →
          </Link>
          <p className="text-sm text-mist">Takes a minute. Just name a topic.</p>
        </div>
      </section>
    </div>
  );
}
