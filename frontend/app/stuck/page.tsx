"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import FieldError from "@/components/FieldError";
import { useMaking } from "@/components/GenerateProgress";
import Icon from "@/components/Icon";
import LevelPicker from "@/components/LevelPicker";
import MicButton from "@/components/MicButton";
import ProgressButton from "@/components/ProgressButton";
import SceneHead from "@/components/SceneHead";
import { Options } from "@/components/QuizCard";
import { api } from "@/lib/api";
import { keptLevel, type Level } from "@/lib/levels";
import { useDraft } from "@/lib/draft";
import { useListen } from "@/lib/listen";
import { modelById, modelFor } from "@/lib/models";
import { smallPhoto } from "@/lib/photo";
import { useHindi } from "@/lib/saved";

type Help = { topic: string; idea: string; hints: string[]; answer: string; check: { question: string; options: string[]; answer_index: number; why: string } | null; engine: string };
type Kept = { question: string; help: Help };
const KEY = "mindstage-stuck", TRY = ["Why does ice float on water?", "Solve 2x + 7 = 19", "Why do we see lightning before thunder?"];
const kept = (): Kept[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x) => x?.help?.idea) : []; } catch { return []; } };

/** For a student with one question and no teacher near: the idea, then a hint at a time, and the answer only when they ask for it. */
export default function Stuck() {
  const [question, setQuestion] = useState(""), [photo, setPhoto] = useState(""), [level, setLevel] = useState<Level>(""), [hi, setHi] = useHindi();
  const [help, setHelp] = useState<Help | null>(null), [asked, setAsked] = useState(""), [shown, setShown] = useState(0), [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [before, setBefore] = useState<Kept[]>([]), file = useRef<HTMLInputElement>(null), steps = useRef<HTMLDivElement>(null);
  const { k } = useMaking(busy), mic = useListen(setQuestion), t = (en: string, h: string) => (hi ? h : en);
  const known = modelFor(help?.topic ?? "", asked, question), model = known ?? modelById("neuron")!;
  useEffect(() => { setLevel(keptLevel()); setBefore(kept()); const q = new URLSearchParams(window.location.search).get("q"); if (q) setQuestion(q.slice(0, 800)); }, []);
  useDraft("stuck", { question: help ? "" : question }, (d) => setQuestion(d.question));

  function open(k: Kept) { setHelp(k.help); setAsked(k.question); setShown(0); setPicked(null); setError(""); window.scrollTo({ top: 0 }); }
  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (question.trim().length < 3 && !photo) return setError(t("Type the question, or add a photo of it.", "प्रश्न लिखें या उसकी फ़ोटो जोड़ें।"));
    setBusy(true); setError("");
    try {
      const got = await api<Help>("/api/study/stuck", { method: "POST", headers: { "Content-Type": "application/json" }, timeoutMs: 120_000, retries: 2, body: JSON.stringify({ question: question.trim(), level, lang: hi ? "hi" : "en", image: photo.split(",")[1] ?? "" }) });
      const one = { question: question.trim() || got.topic || t("A photo", "एक फ़ोटो"), help: got }, all = [one, ...kept().filter((x) => x.question !== one.question)].slice(0, 12);
      try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage blocked: it lasts for this visit */ }
      setBefore(all); open(one);
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  async function add(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    try { setPhoto(await smallPhoto(f)); setError(""); } catch { setError(t("That photo could not be read. Try another one.", "यह फ़ोटो पढ़ी नहीं जा सकी। दूसरी फ़ोटो आज़माएँ।")); }
  }
  const more = () => { setShown(shown + 1); setTimeout(() => steps.current?.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 60); };

  if (!help) return (
    <div lang={hi ? "hi" : undefined}>
      <SceneHead model={model} clarity={busy ? 0.1 + k * 0.5 : question || photo ? 0.22 : 0.12}>
          <form onSubmit={ask} aria-busy={busy}>
            <h1>{t("Stuck on something?", "कहीं अटक गए?")}</h1>
            <p className="lead mt-4 max-w-xl">{t("Get one hint at a time, so you still solve it yourself. The answer is there when you want it.", "एक बार में एक संकेत, ताकि हल आप ही करें। उत्तर भी मिलेगा, जब आप चाहें।")}</p>
            <div className="ask-row on-night mt-7 !flex-col">
              <textarea value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={800} rows={3} placeholder={t("Type the question", "प्रश्न लिखें")} aria-label={t("Your question", "आपका प्रश्न")} readOnly={busy} aria-invalid={!!error} aria-describedby="question-error" className="min-h-[92px] w-full resize-none bg-transparent px-3.5 py-2.5 text-[1.15rem] leading-snug outline-0 placeholder:text-soft" />
              {photo && <div className="flex items-center gap-3 px-3">{/* eslint-disable-next-line @next/next/no-img-element -- the student's own photo, not sent until they ask */}
                <img src={photo} alt={t("Your photo", "आपकी फ़ोटो")} className="h-20 max-w-40 rounded-lg object-cover" /><button type="button" onClick={() => setPhoto("")} className="min-h-11 underline underline-offset-4">{t("Remove", "हटाएँ")}</button></div>}
              <div className="help-row flex items-center gap-1">
                <button type="button" onClick={() => file.current?.click()} className="tool !text-ink"><Icon name="photo" />{t("Photo", "फ़ोटो")}</button>
                <MicButton mic={{ ...mic, flip: () => mic.flip(hi ? "hi-IN" : "en-IN") }} label={t("Say the question", "प्रश्न बोलें")} />
                <ProgressButton busy={busy} k={k} className="ml-auto" step={photo ? t("Reading your photo", "फ़ोटो पढ़ी जा रही है") : t("Finding the idea behind it", "इसके पीछे का विचार खोजा जा रहा है")}>{t("Help me", "मदद करें")}</ProgressButton>
              </div>
              <input ref={file} type="file" accept="image/*" onChange={add} hidden />
            </div>
            <FieldError id="question-error">{error || mic.problem}</FieldError>
            <div className="mt-3 flex flex-wrap gap-2">{TRY.map((q) => <button key={q} type="button" lang="en" className="chip text-left" onClick={() => setQuestion(q)}>{q}</button>)}</div>
            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3"><LevelPicker value={level} onChange={setLevel} /><button type="button" onClick={() => setHi(!hi)} lang={hi ? "en" : "hi"} className="min-h-11 font-semibold underline underline-offset-4">{hi ? "English" : "हिंदी"}</button></div>
          </form>
      </SceneHead>
      {before.length > 0 && !busy && <section className="pt-12"><h2>{t("Asked before", "पहले पूछे गए")}</h2>
        <ul className="mt-4 divide-y divide-line">{before.map((x) => <li key={x.question}><button type="button" onClick={() => open(x)} className="flex min-h-14 w-full items-center justify-between gap-4 py-2 text-left hover:underline"><span className="line-clamp-2">{x.question}</span><Icon name="fwd" className="text-soft" /></button></li>)}</ul></section>}
    </div>
  );

  const all = help.hints.length + (help.answer ? 1 : 0), done = shown >= all, right = picked !== null && picked === help.check?.answer_index;
  return (
    <div lang={hi ? "hi" : undefined}>
      <SceneHead model={model} clarity={picked !== null && right ? 1 : 0.2 + 0.6 * (all ? shown / all : 1)}>
        <button type="button" onClick={() => { setHelp(null); setAsked(""); setQuestion(""); setPhoto(""); }} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 px-2 text-soft hover:text-ink"><Icon name="back" />{t("Ask something else", "कुछ और पूछें")}</button>
        <p className="mt-2 line-clamp-4 text-[1.1rem] text-soft">{asked}</p>
        <h1 className="mt-4 !text-[clamp(1.5rem,2.5vw,2.2rem)] !leading-[1.25] !tracking-[-.012em]">{help.idea}</h1>
        {known && <Link href={`/explore/${known.id}`} className="btn-2 btn-small mt-6"><Icon name="cube" />{t("See it in 3D", "3D में देखें")}</Link>}
      </SceneHead>
      <div className="mx-auto max-w-3xl pt-10">
        <div ref={steps} aria-live="polite">
          {help.hints.slice(0, shown).map((h, i) => <div key={i} className="rise scroll-mb-40 border-b border-line py-5"><b className="text-soft">{t(`Hint ${i + 1}`, `संकेत ${i + 1}`)}</b><p className="mt-1 text-[1.2rem] leading-normal">{h}</p></div>)}
          {done && help.answer && <div className="rise scroll-mb-40 py-6"><h2>{t("The answer", "उत्तर")}</h2><p className="mt-3 whitespace-pre-line text-[1.15rem] leading-relaxed">{help.answer}</p></div>}
        </div>
        {!done && <div className="mt-6 flex flex-wrap items-center gap-3">
          {shown < help.hints.length && <button type="button" onClick={more} className="btn">{shown ? t("Another hint", "एक और संकेत") : t("Give me a hint", "संकेत दें")}</button>}
          {help.answer && <button type="button" onClick={() => { setShown(all); }} className={shown < help.hints.length ? "btn-2" : "btn"}>{t("Show the answer", "उत्तर दिखाएँ")}</button>}
        </div>}
        {done && help.check && <section className="mt-6 border-t border-line pt-8">
          <h2>{t("Now one on your own", "अब एक ख़ुद हल करें")}</h2><p className="mt-3 text-[1.15rem]">{help.check.question}</p>
          <Options options={help.check.options} picked={picked} answer={picked === null ? null : help.check.answer_index} onPick={setPicked} />
          {picked !== null && <p className="rise mt-4" role="status"><b className="block text-[1.1rem]">{right ? t("That's right", "सही जवाब") : t("Not this time", "इस बार नहीं")}</b>{help.check.why}</p>}
        </section>}
        {help.engine !== "demo" && <p className="mt-10 text-[15px] text-soft">{t("Written by AI, so it can be wrong. Check it with your book or your teacher.", "यह AI ने लिखा है और ग़लत हो सकता है। अपनी किताब या शिक्षक से जाँच लें।")}</p>}
      </div>
    </div>
  );
}
