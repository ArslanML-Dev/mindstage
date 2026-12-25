"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { Spinner } from "@/components/GenerateProgress";
import QRCode from "@/components/QRCode";
import Visual from "@/components/Visual";
import { useAccount } from "@/lib/account";
import { api, type AskOut } from "@/lib/api";
import { classKey } from "@/lib/classes";
import { useLesson } from "@/lib/useLesson";
import { useLive } from "@/lib/useLive";

type Recognition = {
  lang: string; interimResults: boolean; start(): void; stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null; onerror: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;

/**
 * Smartboard presenter: one scene at a time, big enough for the back row. Keyboard (or a clicker) moves the
 * scenes, the board narrates, notes build up on the side like chalk, and the room can ask the board a doubt
 * out loud. If any students did join online, they follow the same scene.
 */
export default function Board({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const { data, error, missing } = useLesson(code);
  const [scene, setScene] = useState(0);
  const account = useAccount();
  const [token, setToken] = useState<string | null>(null);
  const [showNotes, setShowNotes] = useState(true);
  const [showQR, setShowQR] = useState(false);
  const [spot, setSpot] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<AskOut | null>(null);
  const [asking, setAsking] = useState(false);
  const [listening, setListening] = useState(false);
  const [askError, setAskError] = useState("");
  const [origin, setOrigin] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const rec = useRef<Recognition | null>(null);

  useEffect(() => { setToken(classKey(code)); setOrigin(window.location.origin); }, [code, account?.email]);
  const { send } = useLive(code, `role=teacher&token=${encodeURIComponent(token ?? "")}`, (m) => {
    if (m.type === "scene") setScene(m.index);
  }, token !== null && !!data);

  const total = data?.lesson.scenes.length ?? 0;
  const goto = useCallback((i: number) => {
    if (!total) return;
    const next = Math.max(0, Math.min(total - 1, i));
    setScene(next);
    send({ type: "goto", index: next });
  }, [send, total]);

  const stopSpeaking = () => { window.speechSynthesis?.cancel(); setSpeaking(false); };
  function narrate() {
    if (!data || !("speechSynthesis" in window)) return;
    if (speaking) return stopSpeaking();
    const s = data.lesson.scenes[scene];
    const u = new SpeechSynthesisUtterance(`${s.title}. ${s.story} ${s.analogy ? "Think of it like this: " + s.analogy : ""}`);
    u.lang = "en-IN";
    u.onend = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    setSpeaking(true);
  }
  useEffect(() => stopSpeaking, [scene]);

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else stage.current?.requestFullscreen().catch(() => {});
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement).tagName)) return;
      const k = e.key.toLowerCase();
      if (["arrowright", " ", "pagedown"].includes(k)) { e.preventDefault(); goto(scene + 1); }
      else if (["arrowleft", "pageup"].includes(k)) { e.preventDefault(); goto(scene - 1); }
      else if (k === "f") toggleFullscreen();
      else if (k === "n") setShowNotes((v) => !v);
      else if (k === "l") setSpot((v) => !v);
      else if (k === "q") setShowQR((v) => !v);
      else if (k === "?" || k === "a") { e.preventDefault(); setAskOpen(true); }
      else if (k === "escape") { setAskOpen(false); setShowQR(false); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goto, scene]);

  // The spotlight pointer follows the mouse or pen without re-rendering React on every move.
  function moveLight(e: React.PointerEvent) {
    if (!spot || !light.current) return;
    const r = stage.current!.getBoundingClientRect();
    light.current.style.setProperty("--x", `${e.clientX - r.left}px`);
    light.current.style.setProperty("--y", `${e.clientY - r.top}px`);
  }

  async function ask(q: string) {
    if (q.trim().length < 3) return;
    setAsking(true);
    setAskError("");
    setAnswer(null);
    try {
      setAnswer(await api<AskOut>(`/api/classrooms/${code}/ask`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ student: "The class", question: q.trim() }),
      }));
    } catch (e) {
      setAskError((e as Error).message);
    } finally {
      setAsking(false);
    }
  }

  function listen() {
    const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) { setAskError("This browser can't listen. Type the question instead (Chrome and Edge can listen)."); return; }
    if (listening) { rec.current?.stop(); return; }
    const r = new Ctor();
    r.lang = "en-IN";
    r.interimResults = true;
    let heard = "";
    r.onresult = (e) => {
      heard = Array.from(e.results).map((res) => res[0].transcript).join(" ");
      setQuestion(heard);
    };
    r.onend = () => { setListening(false); if (heard) ask(heard); };
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  }

  if (error && !missing) {
    return (
      <div className="mt-20 text-center">
        <p role="alert">{error}</p>
        <button onClick={() => window.location.reload()} className="press mt-5 rounded-full bg-spot px-6 py-3 font-semibold text-ink">Try again</button>
      </div>
    );
  }
  const noClass = error.startsWith("No class"); // a mistyped or deleted code, not a class waiting for its lesson
  if (error) {
    return (
      <div className="scene-in mx-auto max-w-xl py-10">
        <h1 className="text-4xl sm:text-5xl">{noClass ? `There's no class ${code}.` : "There's nothing to present yet."}</h1>
        <p className="mt-4 text-lg text-mist">
          {noClass ? "Check the code, or start from a topic and get a lesson in about a minute." : token !== null ? "This class has no lesson. Add your notes to it, or start from a topic and get a lesson in about a minute." : "This class has no lesson. If it's yours, sign in to add its lesson. Or start one of your own from any topic."}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {noClass ? null : token !== null ? <Link href={`/teach/${code}`} className="press rounded-full bg-spot px-7 py-3.5 font-semibold text-ink hover:bg-paper">Add notes to class {code}</Link>
            : <Link href={`/signin?next=/board/${code}`} className="press rounded-full bg-spot px-7 py-3.5 font-semibold text-ink hover:bg-paper">Sign in</Link>}
          <Link href="/board" className="press rounded-full border border-line px-6 py-3.5 font-semibold hover:border-spot">Start from a topic</Link>
        </div>
      </div>
    );
  }
  if (!data) return <div className="mt-10 space-y-4"><div className="shimmer h-16 w-2/3" /><div className="shimmer h-[60vh]" /></div>;

  const { lesson } = data;
  const s = lesson.scenes[scene];
  const notesShown = Math.max(1, Math.ceil(((scene + 1) / total) * lesson.summary_notes.length));
  const joinUrl = `${origin}/class/${code}`;

  return (
    <div ref={stage} onPointerMove={moveLight}
      className="board relative left-1/2 flex min-h-[calc(100vh-7rem)] w-[calc(100vw-1.5rem)] max-w-[1800px] -translate-x-1/2 flex-col overflow-hidden rounded-3xl border border-line bg-ink">
      <div className="board-beams pointer-events-none absolute inset-0" aria-hidden />
      {spot && <div ref={light} className="board-light pointer-events-none absolute inset-0 z-20" aria-hidden />}

      <header className="relative z-10 flex flex-wrap items-center gap-3 border-b border-line/70 px-6 py-3">
        <p className="eyebrow text-spot">On stage</p>
        <p className="min-w-0 flex-1 truncate font-display text-lg italic">{lesson.topic}</p>
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          {[
            [speaking ? "■ Stop" : "🔊 Narrate", narrate, "Read this scene aloud"],
            ["🎤 Ask the board", () => setAskOpen(true), "Ask a doubt (A)"],
            [showNotes ? "Hide notes" : "📝 Notes", () => setShowNotes(!showNotes), "Board notes (N)"],
            [spot ? "Spotlight on" : "🔦 Spotlight", () => setSpot(!spot), "Spotlight pointer (L)"],
            ["⛶", toggleFullscreen, "Full screen (F)"],
          ].map(([label, fn, title]) => (
            <button key={title as string} onClick={fn as () => void} title={title as string}
              className="press rounded-full border border-line px-3 py-1.5 text-mist hover:border-spot hover:text-paper">
              {label as string}
            </button>
          ))}
          <button onClick={() => setShowQR(!showQR)} title="Let students join online (Q)"
            className="press rounded-full border border-line px-3 py-1.5 text-mist hover:border-spot hover:text-paper">Online join</button>
        </div>
      </header>

      <div className={`relative z-10 grid flex-1 gap-8 p-6 sm:p-10 ${showNotes ? "xl:grid-cols-[1fr_320px]" : ""}`}>
        <article key={scene} className="scene-in flex flex-col gap-8">
          <div>
            <p className="eyebrow">Scene {scene + 1} of {total}</p>
            <h2 className="gilded mt-3 font-display text-5xl leading-[1.05] sm:text-6xl 2xl:text-7xl">{s.title}</h2>
          </div>
          <div className={`grid items-start gap-10 ${showNotes ? "2xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]" : "xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]"}`}>
            <div className="space-y-6">
              <p className="fade-up text-2xl leading-relaxed text-[#efe3cf] 2xl:text-[1.7rem]" style={{ "--i": 1 } as React.CSSProperties}>{s.story}</p>
              {s.analogy && (
                <p className="fade-up border-l-4 border-spot pl-5 text-xl italic text-mist" style={{ "--i": 3 } as React.CSSProperties}>
                  Think of it like this: {s.analogy}
                </p>
              )}
            </div>
            <div className="board-visual rounded-3xl border border-line bg-panel/70 p-6 text-lg">
              <Visual v={s.visual} />
            </div>
          </div>
        </article>

        {showNotes && (
          <aside className="chalkboard rounded-3xl p-6" aria-label="Board notes">
            <p className="eyebrow text-mist">Board notes</p>
            <ol className="mt-4 space-y-3">
              {lesson.summary_notes.slice(0, notesShown).map((n, i) => (
                <li key={i} className={`chalk text-[1.05rem] leading-snug ${i === notesShown - 1 ? "chalk-new" : ""}`}>
                  <span className="mr-2 font-mono text-spot">{i + 1}.</span>{n}
                </li>
              ))}
            </ol>
            <Link href={`/class/${code}/handout`} target="_blank"
              className="mt-6 inline-block text-sm text-mist underline decoration-line underline-offset-4 hover:text-paper">
              Print the full notes for the class
            </Link>
          </aside>
        )}
      </div>

      <footer className="relative z-10 flex items-center gap-4 border-t border-line/70 px-6 py-3">
        <button onClick={() => goto(scene - 1)} disabled={scene === 0} aria-label="Previous scene"
          className="press rounded-full border border-line px-4 py-2 disabled:opacity-30">←</button>
        <div className="flex flex-1 gap-1.5">
          {lesson.scenes.map((sc, i) => (
            <button key={i} onClick={() => goto(i)} aria-label={`Scene ${i + 1}: ${sc.title}`}
              className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= scene ? "bg-spot" : "bg-line hover:bg-mist/40"}`} />
          ))}
        </div>
        <button onClick={() => goto(scene + 1)} disabled={scene + 1 >= total} aria-label="Next scene"
          className="press rounded-full bg-spot px-5 py-2 font-semibold text-ink hover:bg-paper disabled:opacity-30">Next →</button>
        <p className="hidden font-mono text-xs text-mist lg:block">← → move · F full screen · A ask · N notes · L spotlight</p>
      </footer>

      {askOpen && (
        <div className="absolute inset-0 z-30 grid place-items-center bg-ink/80 p-6 backdrop-blur-sm" role="dialog" aria-label="Ask the board"
          onClick={(e) => { if (e.target === e.currentTarget) setAskOpen(false); }}>
          <div className="pop w-full max-w-3xl rounded-3xl border border-line bg-panel p-8">
            <p className="eyebrow text-spot">A question from the room</p>
            <form onSubmit={(e) => { e.preventDefault(); ask(question); }} className="mt-4 flex gap-3">
              <input value={question} onChange={(e) => setQuestion(e.target.value)} autoFocus maxLength={500}
                placeholder="Why do leaves change colour in autumn?" aria-label="Question"
                className="min-w-0 flex-1 rounded-2xl border border-line bg-ink px-5 py-4 text-2xl outline-none focus:border-spot" />
              <button type="button" onClick={listen} aria-pressed={listening} title="Speak the question"
                className={`press rounded-2xl border px-5 text-2xl ${listening ? "listening border-spot text-spot" : "border-line"}`}>🎤</button>
              <button disabled={asking} className="press rounded-2xl bg-spot px-6 font-semibold text-ink disabled:opacity-60">Ask</button>
            </form>
            {listening && <p className="mt-3 text-sm text-spot">Listening… speak, then pause.</p>}
            {asking && <p className="mt-6 flex items-center gap-3 text-mist"><Spinner /> Looking it up in today&apos;s notes…</p>}
            {askError && <p className="mt-4 text-red-400" role="alert">{askError}</p>}
            {answer && (
              <div className="fade-up mt-6 space-y-4">
                <p className="text-2xl leading-relaxed">{answer.answer}</p>
                {answer.sources.length > 0 && (
                  <details className="text-sm text-mist">
                    <summary className="cursor-pointer">From the notes ({answer.sources.length} passages)</summary>
                    <ol className="mt-2 space-y-2">
                      {answer.sources.map((src) => <li key={src.position}>[{src.position + 1}] {src.text}…</li>)}
                    </ol>
                  </details>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {showQR && (
        <div className="pop absolute bottom-20 right-6 z-30 rounded-3xl border border-line bg-panel p-5 text-center shadow-2xl">
          {origin && <QRCode text={joinUrl} size={200} label={`QR code to join this class at ${joinUrl}`} />}
          <p className="mt-3 text-sm text-mist">Scan to follow on a phone or laptop</p>
          <p className="font-mono text-lg tracking-[0.3em]">{code}</p>
        </div>
      )}
    </div>
  );
}
