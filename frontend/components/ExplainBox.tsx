"use client";
import { useEffect, useState } from "react";
import ReadAloud from "./ReadAloud";
import Spinner from "./Spinner";
import { api, type ExplainOut, type ExplainStyle } from "@/lib/api";
import { inLang, type Lang } from "@/lib/language";

const STYLES: [ExplainStyle, string][] = [["simpler", "Simpler"], ["example", "With an example"], ["exam", "For an exam"]];

/** GenAI: the current idea explained again in another way, on request, grounded in the notes. */
export default function ExplainBox({ code, scene, lang }: { code: string; scene: number; lang: Lang }) {
  const [style, setStyle] = useState<ExplainStyle | null>(null);
  const [out, setOut] = useState<ExplainOut | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cache, setCache] = useState<Record<string, ExplainOut>>({});

  useEffect(() => { setOut(null); setStyle(null); setError(""); }, [scene, lang]);

  async function run(s: ExplainStyle) {
    setStyle(s);
    setError("");
    const key = `${scene}-${s}-${lang}`;
    if (cache[key]) { setOut(cache[key]); return; }
    setBusy(true);
    setOut(null);
    try {
      const r = await api<ExplainOut>(`/api/classrooms/${code}/explain`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scene, style: s, lang }),
      });
      setCache((c) => ({ ...c, [key]: r }));
      setOut(r);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <h3 className="!text-[1.45rem]">Explain it another way</h3>
      <div className="mt-4 flex flex-wrap gap-2">
        {STYLES.map(([s, label]) => <button key={s} type="button" onClick={() => run(s)} disabled={busy} aria-pressed={style === s} className="chip">{label}</button>)}
      </div>
      <div aria-live="polite">
        {busy && <p className="mt-4 flex items-center gap-3 text-soft"><Spinner /> Writing it now</p>}
        {error && <p className="mt-4 text-bad" role="alert">{error}</p>}
        {out && !busy && <><p key={`${scene}-${out.style}`} {...inLang(lang)} className="rise mt-4 whitespace-pre-line text-[1.08rem] leading-relaxed">{out.text}</p><ReadAloud text={out.text} lang={lang} /></>}
      </div>
    </section>
  );
}
