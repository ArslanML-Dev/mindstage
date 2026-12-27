import { ClarityRow, FirstModels, Hero, Pictures, Tasks, TryBoard } from "@/components/Home";

const HELPS = [
  ["Reads your handwriting", "Photograph a notebook page or bring a PDF, and it can be taught."],
  ["Answers out loud", "Anyone can ask the board. It answers from today's notes and shows the lines it used."],
  ["Prepares the teacher", "For every idea: what to say, what to ask, and the mistake to expect."],
  ["Waits for the class", "Lessons can move on by themselves, and stop when too many students tap “I'm lost”."],
  ["Looks at drawings", "A student draws an idea from memory, and hears what they got and what is missing."],
  ["Runs the room", "A timer the back row can see, and a fair pick that asks everyone once before anyone twice."],
  ["Reads itself aloud", "Any lesson can be replayed at home as a narrated story."],
  ["Shows who uses it at work", "Every lesson ends with three jobs that use the topic and one real task to do."],
  ["Prints on one page", "The lesson, its key points and a quiz, for students without a phone."],
];

/** What keeps students from following a lesson, where that is shown, and what MindStage does about it. */
const GAPS: { does: string; how: string; go: [string, string]; why: string; source: [string, string] }[] = [
  { does: "In their own language", how: "Read the lesson, its questions and its handout in any of 12 languages. The English terms stay beside the words, because exams use them.", go: ["/join", "Join a class"],
    why: "In a review of 45 studies, children taught in the language they speak at home understood more of what they read and wrote better.", source: ["https://doi.org/10.1002/cl2.1351", "Campbell Systematic Reviews, 2023"] },
  { does: "Starting with reading", how: "Two minutes with each child show who can't read or count yet. Children then sit in groups by what they can do, and each group gets something to do.", go: ["/reading", "Check reading"],
    why: "In 2024, 23.4% of class 3 children in rural government schools could read a class 2 text.", source: ["https://asercentre.org/wp-content/uploads/2022/12/ASER-2024-National-findings.pdf", "ASER 2024"] },
  { does: "Even with one teacher for the whole school", how: "Two to four classes in one room get one plan: what each class does, minute by minute, and which one the teacher sits with.", go: ["/plan/room", "Plan for the room"],
    why: "In 2025-26, 1,00,843 schools in India had a single teacher.", source: ["https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/aug/doc2026817960201.pdf", "UDISE+ 2025-26, Ministry of Education"] },
  { does: "From what they already know", how: "Before a lesson, three quick questions show which basics the class is missing. Any of them can be taught first.", go: ["/board", "Make a lesson"],
    why: "In a study of students from Delhi's government schools, those in class 9 were about four and a half years behind in maths.", source: ["https://www.nber.org/papers/w22923", "Muralidharan, Singh and Ganimian"] },
  { does: "With or without internet", how: "A lesson opened once stays on the device, with its pictures and questions. Revision answers are sent when the connection is back.", go: ["/board", "Open a lesson"],
    why: "67.4% of schools in India have internet. The rest, about one in three, don't.", source: ["https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/aug/doc2026817960201.pdf", "UDISE+ 2025-26, Ministry of Education"] },
  { does: "By thinking, not copying", how: "Stuck on a question? You get one hint at a time, then the step before it if it still isn't clear.", go: ["/stuck", "Get a hint"],
    why: "Nearly 1,000 students practised maths with AI. With a plain chatbot they scored 17% lower in the exam than students without AI. With hints instead of answers, that harm mostly went away.", source: ["https://doi.org/10.1073/pnas.2422633122", "Bastani and others, PNAS 2025"] },
];

const Dots = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <figure>
    <div className="grid grid-cols-10 gap-[5px]" aria-hidden>{Array.from({ length: 100 }, (_, i) => <i key={i} className={`aspect-square rounded-full ${i < n ? "bg-white" : "bg-white/20"}`} />)}</div>
    <figcaption className="mt-4 leading-snug"><b className="block text-[clamp(2.4rem,5vw,4rem)] font-semibold leading-none tracking-tight">{n}</b> {children}</figcaption>
  </figure>
);

export default function Home() {
  return (
    <>
      <Hero />
      <Tasks />
      <FirstModels />
      <Pictures />
      <TryBoard />

      <section>
        <h2 className="!text-[clamp(1.9rem,3.6vw,3.1rem)]">Every answer has somewhere to go</h2>
        <div className="mt-12 grid items-center gap-8 lg:grid-cols-[1fr_2.5fr] lg:gap-20">
          <div>
            <h3 className="!text-[1.45rem]">Teachers see what to teach again</h3>
            <p className="mt-3 text-soft">The fuzzier the drawing, the fewer students got it. This is a sample class.</p>
            <a href="/teach/overview?sample" className="btn-2 mt-6">See a class report</a>
          </div>
          <ClarityRow items={[{ big: "36%", text: "Limiting factors", figure: "curve", k: 0.3 }, { big: "57%", text: "Stomata", figure: "stomata", k: 0.5 },
            { big: "68%", text: "Osmosis", figure: "osmosis", k: 0.64 }, { big: "94%", text: "Light reactions", figure: "chloroplast", k: 1 }]} />
        </div>
        <div className="mt-16 grid items-center gap-8 lg:grid-cols-[1fr_2.5fr] lg:gap-20">
          <div>
            <h3 className="!text-[1.45rem]">Students watch it come clear</h3>
            <p className="mt-3 text-soft">What they missed comes back as a few questions, further apart each time.</p>
            <a href="/me?sample" className="btn-2 mt-6">See a student&apos;s progress</a>
          </div>
          <ClarityRow items={[{ big: "1 day", text: "after missing it", figure: "leaf", k: 0.3 }, { big: "3 days", text: "later", figure: "leaf", k: 0.5 },
            { big: "7 days", text: "later", figure: "leaf", k: 0.68 }, { big: "16 days", text: "answers from memory", figure: "leaf", k: 1 }]} />
        </div>
      </section>

      <section className="pt-20 md:pt-32">
        <h2 className="max-w-[17em] !text-[clamp(1.9rem,3.6vw,3.1rem)]">Every student can follow the lesson</h2>
        <div className="mt-10">
          {GAPS.map((g) => (
            <div key={g.does} className="grid gap-x-20 gap-y-4 border-t border-line py-8 lg:grid-cols-2">
              <div><h3 className="!text-[1.45rem]">{g.does}</h3><p className="mt-2">{g.how}</p><a href={g.go[0]} className="link mt-1 inline-block py-2.5">{g.go[1]}</a></div>
              <p className="text-soft lg:pt-1">{g.why} <a href={g.source[0]} className="underline underline-offset-4 hover:text-ink">{g.source[1]}</a></p>
            </div>
          ))}
        </div>
      </section>

      <section className="py-20 md:py-32">
        <h2 className="!text-[clamp(1.9rem,3.6vw,3.1rem)]">What else it does in a class</h2>
        <dl className="mt-10 grid gap-x-16 sm:grid-cols-2">
          {HELPS.map(([name, text]) => (
            <div key={name} className="border-t border-line py-6"><dt className="text-xl font-semibold tracking-tight">{name}</dt><dd className="mt-1.5 text-soft">{text}</dd></div>
          ))}
        </dl>
      </section>

      <section className="bleed -mb-16 bg-band py-16 text-white md:py-28">
        <div className="grid items-center gap-12 md:grid-cols-[1fr_1.1fr] md:gap-24">
          <div>
            <h2 className="!text-[clamp(1.9rem,3.6vw,3.1rem)]">Fewer students fail when they take part</h2>
            <p className="mt-5 max-w-[34em] text-[1.1rem]">Across 225 studies of science, engineering and maths courses, 34% failed with lectures alone and 22% failed with active learning.{" "}
              <a className="underline underline-offset-4" href="https://doi.org/10.1073/pnas.1319030111">Freeman and others, PNAS 2014</a></p>
          </div>
          <div className="grid grid-cols-2 gap-6 sm:gap-12"><Dots n={34}>of 100 fail with lectures alone</Dots><Dots n={22}>of 100 fail with active learning</Dots></div>
        </div>
      </section>
    </>
  );
}
