"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import LiquidHeart from "./LiquidHeart";
import ModelCard from "./ModelCard";
import SolidView, { paperOf } from "./SolidView";
import { modelById, MODELS, say } from "@/lib/models";
import { savePoster } from "@/lib/poster";
import { useHindi, useSaved } from "@/lib/saved";
import { inkOf, type Solid } from "@/lib/solid";
import { toast } from "@/lib/toast";
import { useTour } from "@/lib/useTour";

const MIDDLE: [number, number, number] = [0, 0.1, 0.68];

/** One model with the page to itself: turn it, open it, change it, hear it explained, or find the parts from memory. */
export default function ModelPage({ id }: { id: string }) {
  const model = modelById(id)!, [hi, setHi] = useHindi(), { saved, flip } = useSaved(), solid = useRef<Solid | null>(null), page = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState(-1), [open, setOpen] = useState(model.begin ?? 0), [lab, setLab] = useState(model.lab?.start ?? 0.5), [touched, setTouched] = useState(false);
  const [quiz, setQuiz] = useState<{ order: number[]; at: number; missed: number[]; wrong: number } | null>(null);
  const t = (en: string, h: string) => (hi ? h : en);
  const tour = useTour(model, hi, (part) => { setFocus(part); if (part >= 0 && model.open) setOpen(1); });
  const near = [...MODELS.filter((m) => m.subject === model.subject && m !== model), ...MODELS.filter((m) => m.subject !== model.subject)].slice(0, 6);
  useEffect(() => { // a search for one part opens the model at that part
    const part = Number(new URLSearchParams(window.location.search).get("part"));
    if (part > 0 && part <= model.parts.length) { setFocus(part - 1); setTouched(true); }
  }, [model]);

  function touch(part: number) {
    setTouched(true);
    if (tour.on) tour.stop();
    if (!quiz) return setFocus(part);
    if (part < 0 || quiz.at >= quiz.order.length) return;
    const target = quiz.order[quiz.at];
    setFocus(part);
    setQuiz(part === target ? { ...quiz, at: quiz.at + 1, wrong: -1 } : { ...quiz, wrong: part, missed: quiz.missed.includes(target) ? quiz.missed : [...quiz.missed, target] });
  }
  useEffect(() => { if (!quiz || focus < 0) return; const id = setTimeout(() => setFocus(-1), 1500); return () => clearTimeout(id); }, [quiz, focus]);
  function startQuiz() { tour.stop(); setFocus(-1); if (model.open) setOpen(0.55); setQuiz({ order: model.parts.map((_, i) => i).sort(() => Math.random() - 0.5), at: 0, missed: [], wrong: -1 }); }
  const over = quiz && quiz.at >= quiz.order.length, first = quiz ? quiz.order.length - quiz.missed.length : 0;
  function keep() {
    const had = saved.includes(model.id);
    flip(model.id);
    toast(had ? t("Taken out of saved", "सहेजे हुए से हटाया") : t("Saved in Explore", "एक्सप्लोर में सहेजा गया"), { undo: had ? () => flip(model.id) : undefined });
  }
  const full = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else page.current?.requestFullscreen?.().catch(() => {}); };

  return (
    <div lang={hi ? "hi" : undefined}>
      <div ref={page} className={`chart-page paper under-header bleed !px-0 ${model.night ? "is-night" : ""}`} style={paperOf(model)}>
        <div className="model-page !min-h-[calc(100svh-64px)]">
          <div className="model-side">
            <Link href="/explore" className="-ml-2 inline-flex min-h-11 items-center gap-1.5 self-start px-2 text-soft hover:text-ink max-lg:hidden"><Icon name="back" />{t("All models", "सभी मॉडल")}</Link>
            <h1 className="mt-2 !text-[clamp(2.6rem,4.6vw,4.4rem)] text-(--title,#a3200f)">{say(model.name, hi)}</h1>
            <p className="mt-3 text-[1.1rem] leading-snug text-soft">{say(model.line, hi)}</p>
            {quiz ? (
              <div className="mt-7" aria-live="polite">
                {over ? <><h2>{quiz.missed.length ? t(`${first} of ${quiz.order.length} at the first try`, `${quiz.order.length} में से ${first} पहली बार में सही`) : t("Every part at the first try", "सभी भाग पहली बार में सही")}</h2>
                  {quiz.missed.length > 0 && <p className="mt-3 text-soft">{t("Look again at", "फिर से देखें")}: {quiz.missed.map((i) => say(model.parts[i].name, hi)).join(", ")}</p>}</>
                  : <><p className="text-soft">{t(`${quiz.at} of ${quiz.order.length} found`, `${quiz.order.length} में से ${quiz.at} मिले`)}</p><h2 key={quiz.at} className="focus-in mt-1">{t(`Touch the ${say(model.parts[quiz.order[quiz.at]].name, false).replace(/^The /, "")}`, `${say(model.parts[quiz.order[quiz.at]].name, true)} को छुएँ`)}</h2>
                    <p className="mt-2 min-h-7 text-warn">{quiz.wrong >= 0 && t(`That's ${say(model.parts[quiz.wrong].name, false)}. Look again.`, `यह ${say(model.parts[quiz.wrong].name, true)} है। फिर देखें।`)}</p></>}
                <div className="mt-5 flex gap-2">{over && <button type="button" onClick={startQuiz} className="btn btn-small">{t("Try again", "फिर से")}</button>}<button type="button" onClick={() => { setQuiz(null); setFocus(-1); }} className="btn-2 btn-small">{t("Show the names", "नाम दिखाएँ")}</button></div>
              </div>
            ) : (
              <ul className="-ml-3.5 mt-5">
                {model.parts.map((p, i) => (
                  <li key={p.name[0]}><button type="button" className="model-part" aria-expanded={focus === i} style={{ "--c": inkOf(p.colour) } as React.CSSProperties} onClick={() => touch(focus === i ? -1 : i)}>
                    <i aria-hidden /><b className="font-semibold">{say(p.name, hi)}</b>{focus === i && <span className="rise mt-1 block pl-6 leading-snug text-soft">{say(p.fact, hi)}</span>}
                  </button></li>
                ))}
              </ul>
            )}
            {model.note && !quiz && <p className="mt-4 text-[15px] text-soft">{say(model.note, hi)}</p>}
            <div className="mt-6 flex flex-wrap gap-2 lg:mt-auto lg:pt-6">
              <Link href={`/board?topic=${encodeURIComponent(model.topic)}`} className="btn"><Icon name="board" />{t("Teach this in class", "कक्षा में पढ़ाएँ")}</Link>
              <button type="button" onClick={quiz ? () => { setQuiz(null); setFocus(-1); } : startQuiz} aria-pressed={!!quiz} className="btn-2">{t("Test yourself", "ख़ुद को परखें")}</button>
            </div>
          </div>

          <div className="relative min-h-0">
            <SolidView model={model} hi={hi} focus={focus} onFocus={touch} open={open} lab={lab} labels={!quiz} hold shift={MIDDLE} solid={solid} count={84000} className="h-full min-h-[54svh]" />
            <div className="absolute right-3 top-2 flex gap-0.5 sm:right-6">
              <button type="button" onClick={tour.on ? tour.stop : () => { setQuiz(null); setTouched(true); tour.start(); }} aria-pressed={tour.on} className="tool"><Icon name={tour.on ? "stop" : "sound"} /><span className="max-sm:hidden">{tour.on ? t("Stop", "रोकें") : t("Explain it", "समझाएँ")}</span></button>
              <button type="button" onClick={() => { tour.stop(); setHi(!hi); }} className="tool font-semibold" lang={hi ? "en" : "hi"}>{hi ? "English" : "हिंदी"}</button>
              <button type="button" onClick={keep} aria-pressed={saved.includes(model.id)} aria-label={t("Save", "सहेजें")} title={t("Save", "सहेजें")} className="tool"><LiquidHeart on={saved.includes(model.id)} /></button>
              <button type="button" onClick={() => solid.current && savePoster(model, solid.current.frame(), hi)} aria-label={t("Save a picture to share", "साझा करने के लिए चित्र")} title={t("Save a picture to share", "साझा करने के लिए चित्र")} className="tool"><Icon name="share" /></button>
              <button type="button" onClick={full} aria-label={t("Full screen", "पूरी स्क्रीन")} title={t("Full screen", "पूरी स्क्रीन")} className="tool max-sm:hidden"><Icon name="full" /></button>
            </div>
            {!touched && <p className="pointer-events-none absolute inset-x-0 bottom-[104px] text-center text-[15px] max-lg:hidden">{t("Drag to turn. Tap a part.", "घुमाने के लिए खींचें। किसी भाग को छुएँ।")}</p>}
            {(model.open || model.lab) && <div className="absolute inset-x-5 bottom-3 mx-auto flex max-w-2xl gap-5 sm:gap-8 lg:inset-x-10 lg:bottom-6">
              {model.open && <label className="flex flex-1 flex-col justify-end"><span className="font-semibold">{say(model.open, hi)}</span><input type="range" min={0} max={100} value={open * 100} onChange={(e) => { if (!open && model.still) solid.current?.face(); setOpen(+e.target.value / 100); setTouched(true); }} style={{ "--at": `${open * 100}%` } as React.CSSProperties} /></label>}
              {model.lab && <label className="block flex-1"><span className="flex justify-between gap-x-2 max-sm:flex-col max-sm:leading-tight"><b className="font-semibold">{say(model.lab.label, hi)}</b><span className="text-soft tabular-nums">{model.lab.read ? say(model.lab.read(lab), hi) : ""}</span></span>
                <input type="range" min={0} max={100} value={lab * 100} aria-valuetext={model.lab.read && say(model.lab.read(lab), hi)} onChange={(e) => { setLab(+e.target.value / 100); setTouched(true); }} style={{ "--at": `${lab * 100}%` } as React.CSSProperties} /></label>}
            </div>}
          </div>
        </div>
      </div>
      <section className="pt-14">
        <h2>{t("Look at these next", "आगे ये देखें")}</h2>
        <div className="rail pb-6">{near.map((m) => <ModelCard key={m.id} model={m} hi={hi} />)}</div>
      </section>
    </div>
  );
}
