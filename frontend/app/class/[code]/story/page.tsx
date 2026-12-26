"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Icon from "@/components/Icon";
import LanguagePicker from "@/components/LanguagePicker";
import SceneView from "@/components/SceneView";
import { localeOf, nameOf, useSaid } from "@/lib/language";
import { speak, voiceFor } from "@/lib/speak";
import { useLesson } from "@/lib/useLesson";

/**
 * Story mode: the lesson plays itself scene by scene with a narrator, at the student's own pace.
 * Narration uses the browser's own speech engine (Web Speech API), so it costs nothing and needs no key.
 */
export default function StoryMode({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const { data, error } = useLesson(code);
  const [scene, setScene] = useState(0);
  const [playing, setPlaying] = useState(false);
  const { want, setWant, lang, lesson, busy } = useSaid(code, data);
  const [rate, setRate] = useState(1);
  const [noVoice, setNoVoice] = useState(false);
  const [canSpeak, setCanSpeak] = useState(true);
  const [spoken, setSpoken] = useState<number>();
  const quiet = useRef(() => {});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const total = data?.lesson.scenes.length ?? 0;
  const lines = useMemo(() => lesson?.scenes.map((s) => `${s.title}. ${s.story} ${s.analogy}`) ?? [], [lesson]);

  useEffect(() => setCanSpeak(typeof window !== "undefined" && "speechSynthesis" in window), []);

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    quiet.current();
    setSpoken(undefined);
  }, []);

  // Speak the current scene; when it ends, move on. Without speech support, wait for a reading-time estimate.
  useEffect(() => {
    stop();
    const text = lines[scene];
    if (!playing || !text || busy) return;
    const next = () => {
      if (scene + 1 < total) setScene(scene + 1);
      else setPlaying(false);
    };
    const voice = canSpeak ? voiceFor(lang) : null, silent = voice === null && (!canSpeak || lang !== "en");
    setNoVoice(silent && canSpeak);
    if (!silent) {
      quiet.current = speak(text, { lang: localeOf(lang), rate, voice: voice ?? undefined, onAt: setSpoken, onEnd: () => { timer.current = setTimeout(next, 900); } });
    } else {
      timer.current = setTimeout(next, (text.split(" ").length / (2.6 * rate)) * 1000 + 1500);
    }
    return stop;
  }, [playing, scene, lang, rate, lines, total, canSpeak, busy, stop]);

  if (error) return <p className="mt-20 text-center text-soft">{error} <Link href={`/class/${code}`} className="link">Back to class</Link></p>;
  if (!data || !lesson) return <div className="grid gap-10 py-10 md:grid-cols-2" role="status" aria-label="Opening the story"><div className="shimmer aspect-square" /><div className="shimmer h-72 self-center" /></div>;
  const current = lesson.scenes[scene];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-5 text-soft">
        <p>{data.lesson.topic}, read aloud</p>
        <Link href={`/class/${code}`} className="link inline-block py-2.5">Back to the class</Link>
      </div>

      <div className="py-4"><SceneView scene={current} spoken={spoken} lang={lang} /></div>
      {!canSpeak && <p className="mt-4 text-soft">This browser can&apos;t speak, so the story moves on after a reading pause instead.</p>}
      {noVoice && <p className="mt-4 text-soft" role="status">This device has no {nameOf(lang)} voice, so read along: each idea stays for as long as it takes to read.</p>}

      <div className="sticky bottom-0 z-10 mt-8 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line bg-page pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
        <button onClick={() => setScene(Math.max(0, scene - 1))} disabled={scene === 0} aria-label="Previous idea" className="icon-btn"><Icon name="back" /></button>
        <button onClick={() => { if (!playing && scene + 1 === total && scene > 0) setScene(0); setPlaying(!playing); }} disabled={busy} className="btn min-w-36">
          <Icon name={playing ? "pause" : "play"} />{playing ? "Pause" : scene + 1 === total && scene > 0 ? "Play again" : "Play"}
        </button>
        <button onClick={() => setScene(Math.min(total - 1, scene + 1))} disabled={scene + 1 >= total} aria-label="Next idea" className="icon-btn"><Icon name="fwd" /></button>
        <ol className="flex min-w-24 flex-1 gap-1.5 max-sm:order-last max-sm:basis-full" aria-label={`Idea ${scene + 1} of ${total}`}>
          {data.lesson.scenes.map((_, i) => <li key={i} className={`h-1.5 flex-1 rounded-full ${i <= scene ? "bg-main" : "bg-line"}`} />)}
        </ol>
        <LanguagePicker value={want} onChange={setWant} busy={busy} />
        <label className="flex items-center gap-2 text-soft">
          Speed
          <select value={rate} onChange={(e) => setRate(Number(e.target.value))} className="min-h-11 rounded-xl border-[1.5px] border-line bg-page px-2 text-ink">
            {[0.8, 1, 1.2, 1.4].map((r) => <option key={r} value={r}>{r}×</option>)}
          </select>
        </label>
      </div>
    </div>
  );
}
