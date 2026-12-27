"use client";
import { useCallback, useEffect, useState } from "react";
import FieldError from "@/components/FieldError";
import Icon from "@/components/Icon";
import LanguagePicker from "@/components/LanguagePicker";
import SceneHead from "@/components/SceneHead";
import Spinner from "@/components/Spinner";
import { api } from "@/lib/api";
import { inLang, nameOf, useLang, type Lang } from "@/lib/language";
import { modelById } from "@/lib/models";
import { answer, cardFor, COLOURS, dropRound, GROUPS, keepRound, keepTexts, keptRounds, keptTexts, roundBefore, RULES, START, TEXTS, total, type At, type Card, type Round, type Skill, type Texts, type Two } from "@/lib/reading";
import { toast } from "@/lib/toast";
import { useWallKeys } from "@/lib/wall";

const CLASSES = [1, 2, 3, 4, 5, 6, 7, 8], day = (at: string, hi: boolean) => new Date(at).toLocaleDateString(hi ? "hi-IN" : undefined, { day: "numeric", month: "short" });

/** For the first years of school: who can't read or count yet, found in two minutes a child, and what to do with each group. */
export default function ReadingCheck() {
  const [lang, setLang] = useLang(), hi = lang === "hi", t = (en: string, h: string) => (hi ? h : en), say = (two: Two) => two[hi ? 1 : 0];
  const [skill, setSkill] = useState<Skill>("reading"), [cls, setCls] = useState(0), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [rounds, setRounds] = useState<Round[]>([]), [open, setOpen] = useState<Round | null>(null), [checking, setChecking] = useState<Texts[] | null>(null);
  useEffect(() => { setRounds(keptRounds()); navigator.serviceWorker?.ready.then((sw) => sw.active?.postMessage({ keep: ["/reading"] })).catch(() => { /* no service worker here */ }); }, []);
  const save = useCallback((r: Round) => { setOpen(r); setRounds(keepRound(r)); }, []);
  const finish = useCallback(() => { setChecking(null); window.scrollTo({ top: 0 }); }, []);

  /** Texts to read in this language: in the app for English and Hindi, else on the device, else written now. */
  async function textsFor(l: Lang): Promise<Texts[]> {
    const have = TEXTS[l] ?? keptTexts(l);
    if (have.length > 1) return have;
    const got = await Promise.allSettled([0, 1].map((number) => api<Texts>("/api/study/reading", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang: l, number }), timeoutMs: 120_000, retries: 2 })));
    const texts = got.flatMap((g) => (g.status === "fulfilled" ? [g.value] : []));
    if (!texts.length && have.length) return have;
    if (!texts.length) throw (got[0] as PromiseRejectedResult).reason;
    keepTexts(l, texts);
    return texts;
  }
  async function start(round: Round) {
    if (busy) return;
    setBusy(true); setError("");
    try { const texts = round.skill === "reading" ? await textsFor(round.lang) : TEXTS.en!; setOpen(round); setChecking(texts); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  /** The same round goes on for the rest of the day. Later it is a new one, to compare with. */
  const again = (r: Round) => start(new Date(r.at).toDateString() === new Date().toDateString() ? r : { ...fresh(), skill: r.skill, lang: r.lang, cls: r.cls });
  const fresh = (): Round => ({ id: Date.now().toString(36), at: new Date().toISOString(), skill, lang, cls, counts: [0, 0, 0, 0, 0] });
  const named = (r: Round) => [r.skill === "reading" ? t("Reading", "पढ़ना") : t("Numbers", "संख्याएँ"), r.cls ? t(`class ${r.cls}`, `कक्षा ${r.cls}`) : "", r.skill === "reading" && r.lang !== lang ? nameOf(r.lang) : ""].filter(Boolean).join(", ");
  const past = rounds.filter((r) => total(r) > 0), model = modelById("eye")!;

  if (checking && open) return <Check round={open} texts={checking} hi={hi} onSave={save} onClose={finish} />;

  if (!open || !total(open)) return (
    <div lang={hi ? "hi" : undefined}>
      <SceneHead model={model} teach>
        <h1>{t("Find out who can read yet", "जानें, कौन पढ़ पाता है")}</h1>
        <p className="lead mt-4 max-w-xl">{t("Two minutes with each child, on your phone. Then teach in groups by what they can do, whatever class they are in.", "फ़ोन पर हर बच्चे के साथ दो मिनट। फिर कक्षा नहीं, जो आता है उसके हिसाब से समूह में पढ़ाएँ।")}</p>
        <div className="mt-7 flex flex-wrap items-center gap-2" role="group" aria-label={t("What to check", "क्या जाँचना है")}>
          {(["reading", "numbers"] as const).map((s) => <button key={s} type="button" className="chip" aria-pressed={skill === s} onClick={() => setSkill(s)}>{s === "reading" ? t("Reading", "पढ़ना") : t("Numbers", "संख्याएँ")}</button>)}
          <LanguagePicker value={lang} onChange={(l) => { setLang(l); setError(""); }} />
        </div>
        <fieldset className="mt-5"><legend className="mb-2 text-soft">{t("Which class? You can leave this out.", "कौन सी कक्षा? चाहें तो छोड़ दें।")}</legend>
          <div className="flex flex-wrap gap-2">{CLASSES.map((c) => <button key={c} type="button" className="day" aria-label={t(`Class ${c}`, `कक्षा ${c}`)} aria-pressed={cls === c} onClick={() => setCls(cls === c ? 0 : c)}>{c}</button>)}</div></fieldset>
        <button type="button" onClick={() => void start(fresh())} disabled={busy} className="btn mt-7">{busy ? <><Spinner />{t("Writing something to read", "पढ़ने का पाठ लिखा जा रहा है")}</> : t("Start with the first child", "पहले बच्चे से शुरू करें")}</button>
        <FieldError id="reading-error">{error}</FieldError>
        <p className="mt-4 max-w-xl text-[15px] text-soft">{t("No names are asked for. Only how many children are in each group is kept, on this device.", "किसी का नाम नहीं पूछा जाता। सिर्फ़ हर समूह में बच्चों की गिनती इसी फ़ोन पर रहती है।")}</p>
      </SceneHead>
      {past.length > 0 && <section className="pt-12">
        <h2>{t("Earlier checks", "पहले की जाँच")}</h2>
        <ul className="mt-5 divide-y divide-line">{past.map((r) => (
          <li key={r.id} className="flex items-center gap-4 py-2">
            <button type="button" onClick={() => { setOpen(r); window.scrollTo({ top: 0 }); }} className="min-w-0 flex-1 py-2 text-left"><b className="block text-lg font-semibold">{named(r)}</b><span className="text-[15px] text-soft">{day(r.at, hi)}, {t(total(r) === 1 ? "1 child" : `${total(r)} children`, total(r) === 1 ? "1 बच्चा" : `${total(r)} बच्चे`)}</span><Bar counts={r.counts} className="mt-2 max-w-md" /></button>
            <button type="button" onClick={() => { setRounds(dropRound(r.id)); toast(t("Deleted the check", "जाँच हटा दी"), { undo: () => setRounds(keepRound(r)) }); }} className="icon-btn text-soft hover:text-bad" aria-label={t(`Delete ${named(r)}, ${day(r.at, hi)}`, `${named(r)}, ${day(r.at, hi)} हटाएँ`)}><Icon name="clear" /></button>
          </li>))}</ul>
      </section>}
      <section className="pt-14"><h2>{t("How it goes", "यह कैसे होता है")}</h2>
        <ol className="mt-5 max-w-3xl">{[t("Sit with one child, away from the others. Hold up the phone and let the child read or work it out.", "एक बच्चे के साथ थोड़ा अलग बैठें। फ़ोन दिखाएँ और उसे पढ़ने या हल करने दें।"), t("Tap yes or not yet. The next card is easier or harder, and most children need two or three.", "हाँ या अभी नहीं दबाएँ। अगला कार्ड आसान या कठिन होगा। ज़्यादातर बच्चों को दो-तीन ही लगते हैं।"), t("Send the child to sit with the group on the screen. When you finish, each group has something to do.", "बच्चे को स्क्रीन पर लिखे समूह में भेजें। अंत में हर समूह के लिए काम तैयार होगा।")].map((s) => <li key={s} className="border-t border-line py-4">{s}</li>)}</ol>
        <p className="mt-3 max-w-3xl text-[15px] text-soft">{t("The steps are those of the ", "इसके चरण ")}<a href="https://asercentre.org/wp-content/uploads/2022/12/ASER-2024-assessment-tasks.pdf" className="underline underline-offset-4 hover:text-ink">{t("ASER survey", "ASER सर्वेक्षण")}</a>{t(". This is for planning your teaching. It is not an exam, and it can't tell why a child finds reading hard.", " के हैं। यह पढ़ाने की योजना के लिए है, परीक्षा नहीं, और यह नहीं बताता कि किसी बच्चे को पढ़ना कठिन क्यों लगता है।")}</p>
      </section>
    </div>
  );

  const before = roundBefore(open, rounds), n = total(open), groups = GROUPS[open.skill], up = (r: Round) => r.counts[3] + r.counts[4];
  const goal = open.skill === "reading" ? t("could read a paragraph", "अनुच्छेद पढ़ सके") : t("could subtract", "घटाव कर सके");
  return (
    <div className="print-plain" lang={hi ? "hi" : undefined}>
      <SceneHead model={model} clarity={0.2 + 0.8 * (up(open) / n)} teach>
        <button type="button" onClick={() => setOpen(null)} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 px-2 text-soft hover:text-ink"><Icon name="back" />{t("All checks", "सभी जाँच")}</button>
        <h1 className="mt-1">{t(`${up(open)} of ${n} ${goal}`, `${n} में से ${up(open)} ${goal}`)}</h1>
        <p className="lead mt-4">{named(open)}, {day(open.at, hi)}</p>
        {before && <p className="mt-2 text-soft">{t(`On ${day(before.at, hi)} it was ${up(before)} of ${total(before)}.`, `${day(before.at, hi)} को ${total(before)} में से ${up(before)} थे।`)}</p>}
        <div className="mt-7 flex flex-wrap gap-2.5">
          <button type="button" onClick={() => void again(open)} disabled={busy} className="btn"><Icon name="fwd" />{t("Check more children", "और बच्चों की जाँच करें")}</button>
          <button type="button" onClick={() => window.print()} className="btn-2"><Icon name="print" />{t("Print the groups", "समूह प्रिंट करें")}</button>
        </div>
        <FieldError id="again-error">{error}</FieldError>
      </SceneHead>
      <h1 className="hidden print:block">{named(open)}, {day(open.at, hi)}</h1>
      <Bar counts={open.counts} className="mt-10" />
      <ol className="mt-4">{groups.map((g, i) => open.counts[i] > 0 && (
        <li key={i} className="grid gap-x-10 gap-y-3 border-t border-line py-7 break-inside-avoid md:grid-cols-[250px_minmax(0,1fr)]">
          <div><h2 className="flex items-center gap-2.5 !text-[1.45rem]"><i className="h-3.5 w-3.5 rounded-[4px]" style={{ background: COLOURS[i] }} aria-hidden />{say(g.name)}</h2><p className="mt-1"><b className="font-semibold">{t(`${open.counts[i]} ${open.counts[i] === 1 ? "child" : "children"}`, `${open.counts[i]} ${open.counts[i] === 1 ? "बच्चा" : "बच्चे"}`)}</b><span className="block text-soft">{say(g.can)}</span></p></div>
          <ul className="space-y-3">{g.next.map((x) => <li key={x[0]}>{say(x)}</li>)}</ul>
        </li>))}</ol>
      <p className="mt-2 border-t border-line pt-6 text-soft">{t("Give a part of every day to these groups. Check again in a few weeks, and let children move on as soon as they are ready.", "हर दिन का कुछ समय इन समूहों को दें। कुछ हफ़्तों बाद फिर जाँचें, और जो बच्चा तैयार हो उसे अगले समूह में भेजें।")}</p>
    </div>
  );
}

function Bar({ counts, className = "" }: { counts: number[]; className?: string }) {
  return <span className={`spend ${className}`} aria-hidden>{counts.map((c, i) => c > 0 && <i key={i} style={{ "--m": c, "--c": COLOURS[i] } as React.CSSProperties} />)}</span>;
}

/** The part the child looks at: one card at a time, as big as the screen allows, with the teacher's two buttons under it. */
function Check({ round, texts, hi, onSave, onClose }: { round: Round; texts: Texts[]; hi: boolean; onSave: (r: Round) => void; onClose: () => void }) {
  const t = (en: string, h: string) => (hi ? h : en), n = total(round), { skill } = round;
  const card = (step: number, child: number) => cardFor(skill, step, texts[child % texts.length]);
  const [at, setAt] = useState<At>(START), [shown, setShown] = useState<Card>(() => card(START.step, n)), [group, setGroup] = useState<number | null>(null), [answers, setAnswers] = useState(false);
  useWallKeys(true, onClose);
  function tap(yes: boolean) {
    const next = answer(at, yes);
    setAnswers(false);
    if ("group" in next) { setGroup(next.group); onSave({ ...round, counts: round.counts.map((c, i) => c + (i === next.group ? 1 : 0)) }); }
    else { setAt(next); setShown(card(next.step, n)); }
  }
  function begin(child: number) { setGroup(null); setAt(START); setShown(card(START.step, child)); setAnswers(false); }
  function undo() { onSave({ ...round, counts: round.counts.map((c, i) => c - (i === group ? 1 : 0)) }); begin(n - 1); }
  const g = group === null ? null : GROUPS[skill][group];
  return (
    <section className="wall flex flex-col" role="dialog" aria-modal aria-label={t("Check one child", "एक बच्चे की जाँच")} lang={hi ? "hi" : undefined}>
      <div className="flex items-start justify-between gap-4"><p className="pt-2.5 text-soft">{t(`Child ${g ? n : n + 1}`, `बच्चा ${g ? n : n + 1}`)}</p><button type="button" onClick={onClose} autoFocus className="tool"><Icon name="yes" />{t("Finish", "पूरा हुआ")}</button></div>
      {g && group !== null ? (
        <div className="rise m-auto max-w-2xl py-8 text-center" role="status">
          <p className="text-soft">{t("Sits with this group", "इस समूह के साथ बैठे")}</p>
          <p className="mt-3 flex items-center justify-center gap-4 text-[clamp(2.4rem,9vw,5rem)] font-semibold leading-tight tracking-tight"><i className="h-[.5em] w-[.5em] shrink-0 rounded-[.12em]" style={{ background: COLOURS[group] }} aria-hidden />{g.name[hi ? 1 : 0]}</p>
          <p className="mt-3">{g.can[hi ? 1 : 0]}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3"><button type="button" onClick={() => begin(n)} className="btn">{t("Next child", "अगला बच्चा")}<Icon name="fwd" /></button><button type="button" onClick={undo} className="btn-2"><Icon name="undo" />{t("Do this one again", "इसी की फिर जाँच करें")}</button></div>
        </div>
      ) : <>
        <div key={`${n}-${at.step}`} className="rise m-auto w-full max-w-4xl py-6" {...(skill === "reading" ? { ...inLang(round.lang), lang: round.lang } : { style: { fontFamily: "system-ui, sans-serif" } /* our zero has a line through it, which a child may not know */ })}>
          {shown.kind === "text" ? <div className="text-[clamp(1.5rem,5.4vw,2.8rem)] font-medium leading-[1.6]">{at.step === 2 ? shown.lines.map((l) => <p key={l}>{l}</p>) : <p>{shown.lines.join(" ")}</p>}</div>
            : <ul className={`grid justify-items-center gap-x-4 gap-y-[clamp(18px,4vh,44px)] text-[clamp(2rem,8vw,4rem)] font-medium leading-tight tabular-nums ${shown.kind === "sums" ? "" : shown.items.length === 9 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-5"}`}>{shown.items.map((x) => <li key={x}>{x}</li>)}</ul>}
        </div>
        <div className="sticky bottom-0 -mx-1 border-t border-line bg-page px-1 pb-[env(safe-area-inset-bottom)] pt-4">
          <p className="text-soft">{RULES[skill][at.step][hi ? 1 : 0]}{shown.kind === "sums" && <> {answers ? <b className="text-ink">{at.step === 3 ? t(`${shown.answers[0].split(", ")[0]}, and ${shown.answers[0].split(", ")[1]} left over`, `भागफल ${shown.answers[0].split(", ")[0]}, शेष ${shown.answers[0].split(", ")[1]}`) : shown.answers.join(", ")}</b> : <button type="button" onClick={() => setAnswers(true)} className="min-h-11 underline underline-offset-4 hover:text-ink">{t("Show me the answer", "उत्तर दिखाएँ")}</button>}</>}</p>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-md"><button type="button" onClick={() => tap(false)} className="btn-2">{t("Not yet", "अभी नहीं")}</button><button type="button" onClick={() => tap(true)} className="btn">{t("Yes", "हाँ")}</button></div>
        </div>
      </>}
    </section>
  );
}
