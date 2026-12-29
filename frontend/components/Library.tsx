"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Chart from "./Chart";
import Glide from "./Glide";
import ModelCard from "./ModelCard";
import { MODELS, say, SUBJECTS, type Subject } from "@/lib/models";
import { useHindi, useSaved } from "@/lib/saved";

const SHIFT: [number, number, number] = [0, 0, 0.8];
type Show = Subject | "All" | "Saved";

/** Everything there is to pick up: one model live at the top, the rest as pictures by subject. */
export default function Library() {
  const [hi, setHi] = useHindi(), { saved } = useSaved(), [show, setShow] = useState<Show>("All"), [at, setAt] = useState(4);
  const t = (en: string, h: string) => (hi ? h : en), top = MODELS[at];
  useEffect(() => { if (new URLSearchParams(window.location.search).has("saved")) setShow("Saved"); }, []);
  const list = show === "All" ? MODELS : show === "Saved" ? MODELS.filter((m) => saved.includes(m.id)) : MODELS.filter((m) => m.subject === show);
  const tabs: Show[] = ["All", ...(Object.keys(SUBJECTS) as Subject[]), ...(saved.length || show === "Saved" ? (["Saved"] as const) : [])];
  return (
    <div lang={hi ? "hi" : undefined}>
      <section className="painted under-header bleed">
        <div className="scene-head">
          <div>
            <h1>{t("Pick it up and look inside", "उठाइए और भीतर देखिए")}</h1>
            <p className="lead mt-4 max-w-md">{t(`${MODELS.length} things from school, in 3D. Turn them, open them, and hear what each part does.`, `स्कूल की ${MODELS.length} चीज़ें, 3D में। घुमाइए, खोलिए और सुनिए कि हर भाग क्या करता है।`)}</p>
            <div className="mt-7 flex flex-wrap gap-2.5">
              <Link href={`/explore/${top.id}`} className="btn">{t("Open", "खोलें")}: {say(top.name, hi)}</Link>
              <button type="button" onClick={() => setAt((at + 1) % MODELS.length)} className="btn-2">{t("Show another", "दूसरा दिखाएँ")}</button>
            </div>
            <button type="button" onClick={() => setHi(!hi)} lang={hi ? "en" : "hi"} className="mt-4 min-h-11 font-semibold underline underline-offset-4">{hi ? "Read in English" : "हिंदी में पढ़ें"}</button>
          </div>
          <Chart model={top} hi={hi} labels open={top.cutFrom === undefined ? 0 : 1} count={84000} shift={SHIFT} />
        </div>
        <div className="dado" />
      </section>
      <Glide className="mb-7 mt-10 flex flex-wrap gap-2" role="group" aria-label={t("Subject", "विषय")}>
        {tabs.map((s) => <button key={s} type="button" className="chip" aria-pressed={show === s} onClick={() => setShow(s)}>{s === "All" ? t("Everything", "सभी") : s === "Saved" ? t("Saved", "सहेजे हुए") : t(s, SUBJECTS[s].hi)}</button>)}
      </Glide>
      <ul className="grid grid-cols-2 gap-x-7 gap-y-16 pt-9 sm:gap-x-9 md:grid-cols-3 lg:grid-cols-4">{list.map((m) => <li key={m.id}><ModelCard model={m} hi={hi} className="max-sm:[&_.chart-line]:hidden" /></li>)}</ul>
      {!list.length && <p className="text-soft">{t("Nothing saved yet. Open a model and tap the heart.", "अभी कुछ सहेजा नहीं है। कोई मॉडल खोलें और दिल पर टैप करें।")}</p>}
    </div>
  );
}
