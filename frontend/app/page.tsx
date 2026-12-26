import { ClarityRow, FirstModels, Hero, Pictures, Tasks, TryBoard } from "@/components/Home";

const HELPS = [
  ["Reads your handwriting", "Photograph a notebook page or bring a PDF, and it can be taught."],
  ["Answers out loud", "Anyone can ask the board. It answers from today's notes and shows the lines it used."],
  ["Prepares the teacher", "For every idea: what to say, what to ask, and the mistake to expect."],
  ["Waits for the class", "Lessons can move on by themselves, and stop when too many students tap “I'm lost”."],
  ["Looks at drawings", "A student draws an idea from memory, and hears what they got and what is missing."],
  ["Runs the room", "A timer the back row can see, and a fair pick that asks everyone once before anyone twice."],
  ["Speaks English and Hindi", "Any lesson can be replayed at home as a narrated story."],
  ["Prints on one page", "The lesson, its key points and a quiz, for students without a phone."],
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
