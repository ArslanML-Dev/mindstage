"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import SceneView from "@/components/SceneView";
import { api, type NarrationOut } from "@/lib/api";
import { useLesson } from "@/lib/useLesson";

type Lang = "en" | "hi";
const LOCALE: Record<Lang, string> = { en: "en-IN", hi: "hi-IN" };

/**
 * Story mode: the lesson plays itself scene by scene with a narrator, at the student's own pace.
 * Narration uses the browser's own speech engine (Web Speech API), so it costs nothing and needs no key.
 */
export default function StoryMode({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const { data, error } = useLesson(code);
  const [scene, setScene] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [lang, setLang] = useState<Lang>("en");
  const [lines, setLines] = useState<Record<Lang, string[]>>({ en: [], hi: [] });
  const [rate, setRate] = useState(1);
  const [note, setNote] = useState("");
  const [canSpeak, setCanSpeak] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const total = data?.lesson.scenes.length ?? 0;

  useEffect(() => setCanSpeak(typeof window !== "undefined" && "speechSynthesis" in window), []);

  const loadLines = useCallback(async (l: Lang) => {
    if (lines[l].length) return true;
    try {
      const out = await api<NarrationOut>(`/api/classrooms/${code}/narration`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang: l }),
      });
      setLines((prev) => ({ ...prev, [l]: out.scenes }));
      return true;
    } catch (e) {
      setNote((e as Error).message);
      return false;
    }
  }, [code, lines]);

  useEffect(() => { if (data) loadLines("en"); }, [data, loadLines]);

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  // Speak the current scene; when it ends, move on. Without speech support, wait for a reading-time estimate.
  useEffect(() => {
    stop();
    const text = lines[lang][scene];
    if (!playing || !text) return;
    const next = () => {
      if (scene + 1 < total) setScene(scene + 1);
      else setPlaying(false);
    };
    if (canSpeak) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = LOCALE[lang];
      u.rate = rate;
      const voice = window.speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-").startsWith(lang));
      if (voice) u.voice = voice;
      u.onend = () => { timer.current = setTimeout(next, 900); };
      window.speechSynthesis.speak(u);
    } else {
      timer.current = setTimeout(next, (text.split(" ").length / (2.6 * rate)) * 1000 + 1500);
    }
    return stop;
  }, [playing, scene, lang, rate, lines, total, canSpeak, stop]);

  async function switchLang(l: Lang) {
    setNote("");
    if (await loadLines(l)) setLang(l);
  }

  if (error) return <p className="mt-20 text-center text-mist">{error} <Link href={`/class/${code}`} className="text-spot underline">Back to class</Link></p>;
  if (!data) return <p className="mt-20 text-center text-mist">Loading the story…</p>;
  const current = data.lesson.scenes[scene];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-mist">
        <p>📖 Story mode · {data.lesson.topic}</p>
        <Link href={`/class/${code}`} className="hover:text-paper">← Back to the live class</Link>
      </div>

      <SceneView scene={current} index={scene} total={total} />

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-panel p-4">
        <button onClick={() => setScene(Math.max(0, scene - 1))} disabled={scene === 0} aria-label="Previous scene"
          className="press rounded-full border border-line px-4 py-2 disabled:opacity-40">←</button>
        <button onClick={() => setPlaying(!playing)} disabled={!lines[lang].length}
          className="press min-w-32 rounded-full bg-spot px-5 py-2 font-semibold text-ink hover:bg-paper disabled:opacity-50">
          {playing ? "❚❚ Pause" : scene + 1 === total && !playing && scene > 0 ? "↺ Play again" : "▶ Play story"}
        </button>
        <button onClick={() => setScene(Math.min(total - 1, scene + 1))} disabled={scene + 1 >= total} aria-label="Next scene"
          className="press rounded-full border border-line px-4 py-2 disabled:opacity-40">→</button>

        <div className="ml-auto flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Narration language" className="flex overflow-hidden rounded-full border border-line">
            {(["en", "hi"] as Lang[]).map((l) => (
              <button key={l} onClick={() => switchLang(l)} aria-pressed={lang === l}
                className={`px-3 py-1.5 ${lang === l ? "bg-spot text-ink" : "text-mist hover:text-paper"}`}>
                {l === "en" ? "English" : "हिंदी"}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-mist">
            Speed
            <select value={rate} onChange={(e) => setRate(Number(e.target.value))}
              className="rounded-md border border-line bg-ink px-2 py-1">
              {[0.8, 1, 1.2, 1.4].map((r) => <option key={r} value={r}>{r}×</option>)}
            </select>
          </label>
        </div>
      </div>
      {!canSpeak && <p className="text-sm text-mist">This browser can&apos;t speak, so the story moves on after a reading pause instead.</p>}
      {note && <p className="text-sm text-warn" role="status">{note}</p>}
      {playing && lines[lang][scene] && (
        <p className="fade-up rounded-xl border border-line bg-ink/40 p-4 text-sm leading-relaxed text-mist" aria-live="polite">
          {lines[lang][scene]}
        </p>
      )}
    </div>
  );
}
