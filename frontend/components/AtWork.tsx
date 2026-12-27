"use client";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import { api } from "@/lib/api";
import { inLang, type Lang } from "@/lib/language";
import { keptLevel } from "@/lib/levels";
import { toast } from "@/lib/toast";
import { useWallKeys } from "@/lib/wall";

type Work = { jobs: { who: string; uses: string }[]; task: string; story: string; need: string[]; steps: string[]; good: string[]; engine: string };

/** After a lesson: who uses this at work, and one real task to do with what is at home or in the classroom. */
export default function AtWork({ topic, lang, onClose }: { topic: string; lang: Lang; onClose: () => void }) {
  const [work, setWork] = useState<Work | null>(null), [error, setError] = useState(""), [tries, setTries] = useState(0), said = inLang(lang);
  useWallKeys(true, onClose);
  useEffect(() => {
    let on = true;
    setError(""); setWork(null);
    api<Work>("/api/study/work", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic: topic.slice(0, 120), level: keptLevel(), lang }), timeoutMs: 180_000, retries: 2 })
      .then((w) => { if (on) setWork(w); }).catch((e: Error) => { if (on) setError(e.message); });
    return () => { on = false; };
  }, [topic, lang, tries]);
  async function copy() {
    if (!work) return;
    const text = [work.task, work.story, `\n${work.need.join(", ")}`, ...work.steps.map((s, i) => `${i + 1}. ${s}`), "", ...work.good.map((g) => `- ${g}`)].join("\n");
    try { await navigator.clipboard.writeText(text); toast("Copied. Paste it into a message"); } catch { toast("This browser blocked copying", { bad: true }); }
  }
  return (
    <section className="wall" role="dialog" aria-modal aria-label="Use it for real">
      <div className="flex items-start justify-between gap-4"><p className="pt-2.5 text-soft">{topic}, at work</p><button type="button" onClick={onClose} autoFocus className="tool"><Icon name="close" />Back to the lesson</button></div>
      <div className="mx-auto max-w-[min(1200px,100%)] py-[clamp(12px,4vh,56px)]" aria-live="polite">
        {error ? <><p className="text-bad" role="alert">{error}</p><button type="button" onClick={() => setTries(tries + 1)} className="btn mt-5">Try again</button></>
          : !work ? <div role="status"><p className="text-[clamp(1.4rem,2.4vw,2.6rem)] font-semibold">Finding who uses this at work</p><div className="shimmer mt-8 h-14" /><div className="shimmer mt-3 h-14" /><div className="shimmer mt-3 h-14" /></div>
          : <div className="rise grid gap-x-20 gap-y-12 text-[clamp(1.05rem,1.3vw,1.5rem)] lg:grid-cols-[1fr_1.35fr]">
              <div><h2 className="!text-[clamp(1.5rem,2.2vw,2.4rem)]">Who uses it</h2>
                <dl className="mt-4" {...said}>{work.jobs.map((j) => <div key={j.who} className="border-t border-line py-4"><dt className="font-semibold">{j.who}</dt><dd className="mt-0.5 text-soft">{j.uses}</dd></div>)}</dl></div>
              <div><div {...said}><h2 className="!text-[clamp(1.8rem,3vw,3.4rem)]">{work.task}</h2><p className="mt-4">{work.story}</p></div>
                <p className="mt-5"><b className="font-semibold">You need.</b> <span {...said}>{work.need.join(", ")}</span></p>
                <ol className="mt-5 list-decimal space-y-2.5 ps-6" {...said}>{work.steps.map((s) => <li key={s} className="ps-1">{s}</li>)}</ol>
                <h3 className="mt-8 !text-[1.15em]">It&apos;s done well if</h3>
                <ul className="mt-3 space-y-2" {...said}>{work.good.map((g) => <li key={g} className="flex gap-3"><Icon name="yes" className="mt-1 shrink-0 text-good" /><span>{g}</span></li>)}</ul>
                <button type="button" onClick={copy} className="btn-2 mt-8"><Icon name="copy" />Copy the task</button>
                {work.engine !== "demo" && <p className="mt-6 text-[15px] text-soft">Written by AI, so it can be wrong. Ask your teacher if something is not clear.</p>}
              </div>
            </div>}
      </div>
    </section>
  );
}
