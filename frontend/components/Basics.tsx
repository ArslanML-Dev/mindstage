"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import { Options } from "./QuizCard";
import { api, type MCQ } from "@/lib/api";
import { inLang, type Lang } from "@/lib/language";
import { keptLevel } from "@/lib/levels";

type Basic = { name: string; lesson: string; recall: string; check: MCQ };

/**
 * Before a lesson: what the class should already know, one question at a time, answered by raising hands. Whatever
 * many of them miss is explained on the spot, and can become a lesson of its own first.
 */
export default function Basics({ topic, lang, onClose }: { topic: string; lang: Lang; onClose: () => void }) {
  const [list, setList] = useState<Basic[] | null>(null), [error, setError] = useState(""), [tries, setTries] = useState(0);
  const [at, setAt] = useState(0), [picked, setPicked] = useState<number | null>(null), [weak, setWeak] = useState<Basic[]>([]);
  useEffect(() => {
    let on = true;
    setError("");
    api<{ basics: Basic[] }>("/api/study/basics", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic, level: keptLevel(), lang }), timeoutMs: 90_000, retries: 2 })
      .then((r) => { if (on) setList(r.basics); }).catch((e: Error) => { if (on) setError(e.message); });
    return () => { on = false; };
  }, [topic, lang, tries]);
  useEffect(() => { // its keys must not turn the lesson underneath
    const keys = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); onClose(); } e.stopPropagation(); };
    document.addEventListener("keydown", keys);
    return () => document.removeEventListener("keydown", keys);
  }, [onClose]);

  const one = list?.[at], missed = !!one && weak.includes(one), said = inLang(lang);
  const next = () => { setAt(at + 1); setPicked(null); };
  const lessonOn = (b: Basic) => `/board?topic=${encodeURIComponent(b.lesson)}`;
  return (
    <section className="wall" role="dialog" aria-modal aria-label="Check the basics first">
      <div className="flex items-start justify-between gap-4">
        <p className="pt-2.5 text-soft">{one ? `Before ${topic}: ${at + 1} of ${list!.length}` : `Before ${topic}`}</p>
        <button type="button" onClick={onClose} autoFocus className="tool"><Icon name="close" />Back to the lesson</button>
      </div>
      <div className="mx-auto max-w-[min(1100px,100%)] py-[clamp(12px,4vh,56px)]" aria-live="polite">
        {error ? <><p className="text-bad" role="alert">{error}</p><button type="button" onClick={() => setTries(tries + 1)} className="btn mt-5">Try again</button></>
          : !list ? <div role="status"><p className="text-[clamp(1.4rem,2.4vw,2.6rem)] font-semibold">Finding what this lesson stands on</p><div className="shimmer mt-8 h-14" /><div className="shimmer mt-3 h-14" /><div className="shimmer mt-3 h-14" /></div>
          : one ? (
            <div key={at} className="rise text-[clamp(1.1rem,1.5vw,1.9rem)]">
              <div {...said}>
                <h2 className="!text-[clamp(1.6rem,3vw,3.6rem)]">{one.check.question}</h2>
                <Options options={one.check.options} picked={picked} answer={picked === null ? null : one.check.answer_index} onPick={setPicked} />
              </div>
              {picked === null ? <div className="mt-6 flex flex-wrap items-center gap-4"><button type="button" onClick={() => setPicked(-1)} className="btn">Show the answer</button><p className="text-[17px] text-soft">Ask for hands on each option first.</p></div> : (
                <div className="rise mt-6">
                  <p {...said}>{one.check.why}</p>
                  {missed ? <div className="rise mt-6 border-t border-line pt-6"><div {...said}><h3 className="!text-[1.25em]">{one.name}</h3><p className="mt-2 leading-relaxed">{one.recall}</p></div><button type="button" onClick={next} className="btn mt-6">{at + 1 < list.length ? "Next question" : "Finish"}<Icon name="fwd" /></button></div> : (
                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <b className="mr-2 font-semibold">How many had it right?</b>
                      <button type="button" onClick={next} className="btn-2">Most of them</button>
                      <button type="button" onClick={() => setWeak([...weak, one])} className="btn-2">Many didn&apos;t</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rise">
              <h2 className="!text-[clamp(1.8rem,3.4vw,3.8rem)]">{weak.length ? "Go over this first" : "They're ready"}</h2>
              {weak.length > 0 && <ul className="mt-6">{weak.map((b) => (
                <li key={b.name} className="flex flex-wrap items-center justify-between gap-x-10 gap-y-3 border-t border-line py-5">
                  <div {...said} className="min-w-0 flex-1 basis-80"><b className="text-[1.25rem] font-semibold">{b.name}</b><p className="mt-1 text-soft">{b.recall}</p></div>
                  <Link href={lessonOn(b)} className="btn-2"><Icon name="board" />Make a lesson on it</Link>
                </li>))}</ul>}
              <button type="button" onClick={onClose} className="btn mt-7">Start {topic}</button>
            </div>
          )}
      </div>
    </section>
  );
}
