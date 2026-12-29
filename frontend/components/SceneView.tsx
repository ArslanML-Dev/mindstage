"use client";
import { useEffect, useMemo, useState } from "react";
import Icon from "./Icon";
import Visual, { noteOf } from "./Visual";
import type { Scene } from "@/lib/api";
import { inLang, type Lang } from "@/lib/language";
import { flowRows, pictureOf, stepsOf, tintOf, wordsOf } from "@/lib/visualFigure";

const LINKED = ["drawing", "model", "flowchart", "cycle", "compare", "timeline"]; // pictures whose parts the story can name
type SheetOf = (focus: number, onFocus: (part: number) => void, words: React.ReactNode) => React.ReactNode;
/** big: sized for a classroom. spoken: the character a voice reading "title. story" has reached. sheet: a page with ink, shown in place of the picture and its words. upto: the last part of the picture built so far. */
type Props = { scene: Scene; big?: boolean; spoken?: number; sheet?: SheetOf; upto?: number; lang?: Lang; children?: React.ReactNode };

/** One idea: its picture, and the words that explain it. A word and its part share a colour, and touching either shows both. */
export default function SceneView(props: Props) {
  return <Idea key={props.scene.title} {...props} />;
}

function Idea({ scene, big = false, spoken, sheet, upto = Infinity, lang = "en", children }: Props) {
  const [focus, setFocus] = useState(-1), [naming, setNaming] = useState(false);
  const { words, tints } = useMemo(() => {
    const pic = pictureOf(scene.visual);
    return { words: wordsOf(scene.story, LINKED.includes(scene.visual.type) ? pic.names : []), tints: pic.names.map((_, i) => tintOf(pic, i)) };
  }, [scene]);
  const flip = (part: number) => setFocus(focus === part ? -1 : part);
  const v = scene.visual, nameable = !sheet && upto >= stepsOf(v) - 1 && (((v.type === "drawing" || v.type === "model") && v.parts.length > 2) || (v.type === "flowchart" && v.nodes.length > 2 && flowRows(v).some((r) => r.length > 1)));

  // While a voice reads the story, the part it is talking about comes forward.
  const said = spoken === undefined ? -2 : (() => {
    let at = scene.title.length + 2, part = -1;
    for (const w of words) { if (at > spoken) break; if (w.part !== undefined) part = w.part; at += w.text.length; }
    return part;
  })();
  useEffect(() => { if (said !== -2) { setFocus(said); return () => setFocus(-1); } }, [said]);

  // Built up part by part, a model comes close to each part in turn, and a part's own note is read out with it.
  const now = focus < 0 && v.type === "model" && upto < Infinity ? Math.min(upto, v.parts.length - 1) : focus, note = noteOf(v, now < 0 && upto < stepsOf(v) - 1 ? upto : now);
  const text = <>
    <h2 className="focus-in" {...inLang(lang)}>{scene.title}</h2>
    <p className="say rise" {...inLang(lang)} style={{ "--i": 2 } as React.CSSProperties}>
      {words.map((w, i) => w.part === undefined ? w.text : (
        <span key={i} role="button" tabIndex={0} aria-pressed={now === w.part || upto === w.part} className="word" style={{ "--c": tints[w.part] } as React.CSSProperties} onClick={() => flip(w.part!)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); flip(w.part!); } }}>{w.text}</span>
      ))}
    </p>
    {note ? <p key={note.name} className="part-note focus-in" aria-live="polite"><b>{note.name}</b>{note.note}</p>
      : scene.analogy && <p className="like rise" {...inLang(lang)} style={{ "--i": 4 } as React.CSSProperties}>{scene.analogy}</p>}
  </>;
  if (sheet) return (
    <article className={`idea-sheet ${big ? "idea-big" : ""}`}>
      {sheet(now, setFocus, text)}
      <div className="idea-words md:hidden">{text}</div>
      {children && <div className="text-center">{children}</div>}
    </article>
  );
  return (
    <article className={`idea idea-${v.type} ${big ? "idea-big" : ""}`}>
      <div className="idea-pic">
        {naming && nameable ? <NameParts scene={scene} onDone={() => setNaming(false)} /> : <Visual v={v} focus={now} onFocus={setFocus} upto={upto} />}
        {nameable && !naming && <p className="mt-1 text-center"><button type="button" onClick={() => { setFocus(-1); setNaming(true); }} className="tool"><Icon name="ask" />Can you name the parts?</button></p>}
      </div>
      <div className="idea-words">{text}{children}</div>
    </article>
  );
}

/** A quick game: the labels turn into question marks, and the class finds each part. A miss says what was touched. */
function NameParts({ scene, onDone }: { scene: Scene; onDone: () => void }) {
  const names = useMemo(() => pictureOf(scene.visual).names, [scene]);
  const deal = () => names.map((_, i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
  const [order, setOrder] = useState(deal), [at, setAt] = useState(0), [touched, setTouched] = useState(-1), [missed, setMissed] = useState<number[]>([]);
  const target = order[at], over = at >= order.length, hide = useMemo(() => new Set(order.slice(at)), [order, at]);
  // The part that was touched stands out for a moment, then the whole picture is back to look at.
  useEffect(() => { if (touched < 0 || over) return; const id = setTimeout(() => setTouched(-1), 1600); return () => clearTimeout(id); }, [touched, at, over]);
  function touch(part: number) {
    if (part < 0 || over) return;
    if (part === target) { setTouched(part); setAt(at + 1); return; }
    setTouched(part);
    setMissed((m) => (m.includes(target) ? m : [...m, target]));
  }
  const wrong = touched >= 0 && !over && hide.has(touched);
  return (
    <div className="flex h-full flex-col">
      <div className="text-center" aria-live="polite">
        {over ? <p className="rise text-[1.3em] font-semibold">{missed.length ? `${order.length - missed.length} of ${order.length} at the first try` : `All ${order.length} at the first try`}</p>
          : <p key={at} className="rise text-[1.3em]">Where is <b>{names[target]}</b>?</p>}
        <p className="min-h-[1.6em] text-soft">{over ? "" : wrong ? `That's ${names[touched]}. Look again.` : `${at} of ${order.length} found`}</p>
      </div>
      <div className="min-h-0 flex-1"><Visual v={scene.visual} focus={touched} onFocus={(p) => touch(p < 0 ? touched : p)} hide={hide} /></div>
      <p className="mt-1 flex justify-center gap-2">
        {over && <button type="button" onClick={() => { setOrder(deal()); setAt(0); setTouched(-1); setMissed([]); }} className="btn-2 btn-small">Again</button>}
        <button type="button" onClick={onDone} className="btn-2 btn-small">{over ? "Back to the picture" : "Show the names"}</button>
      </p>
    </div>
  );
}
