"use client";
import { useMemo } from "react";
import "./NotePage.css";
import GrainView from "./GrainView";
import Spinner from "./Spinner";
import Visual from "./Visual";
import type { Lesson } from "@/lib/api";
import { knownFigure } from "@/lib/figures";
import { SUBJECTS } from "@/lib/models";
import type { Pigment } from "@/lib/grains";
import type { NoteLine, NoteState } from "@/lib/useNotePage";
import { inkOf, pictureOf, pigment, stepsOf, wordsOf } from "@/lib/visualFigure";

const NAMED = ["drawing", "flowchart", "cycle"]; // pictures whose parts have short names
const PAPERS = Object.values(SUBJECTS).map((s) => s.paper); // the wall charts' papers, one after the other
const tint = (c: Pigment) => ({ "--c": `var(--g-${c})`, "--t": inkOf(c) }) as React.CSSProperties;
/** How many lines the text takes beside a picture, so that a full page keeps the whole width. */
const rows = (lines: NoteLine[]) => lines.reduce((n, l) => n + (l.k === "h" ? 2 : Math.ceil(l.t.length / 34) + 0.5), 0);
const wordsIn = (text: string) => new Set(text.toLowerCase().match(/[\p{L}]{4,}/gu) ?? []);

/** The lesson's drawing that this page talks about, if there is one. */
function drawingFor(lines: NoteLine[], lesson?: Lesson) {
  const said = wordsIn(lines.map((l) => l.t).join(" "));
  let best = 2, found: Extract<Lesson["scenes"][number]["visual"], { type: "drawing" }> | undefined;
  for (const { title, visual } of lesson?.scenes ?? []) {
    if (visual.type !== "drawing") continue;
    const score = [...wordsIn(`${title} ${visual.parts.map((p) => p.name).join(" ")}`)].filter((w) => said.has(w)).length;
    if (score > best) [best, found] = [score, visual];
  }
  return found;
}

/** A line with the lesson's words marked in the colour they have in its pictures, and the word being explained made strong. */
function Words({ text, names, colours }: { text: string; names: string[]; colours: Pigment[] }) {
  const lead = /^([^:=]{2,32}?)(:| [-–] )(?=\s?\S)/.exec(text), rest = lead ? text.slice(lead[1].length) : text;
  return <>{lead && <b className="note-lead">{lead[1]}</b>}{wordsOf(rest, names).map((w, i) => (w.part === undefined ? w.text : <span key={i} className="note-term" style={tint(colours[w.part])}>{w.text}</span>))}</>;
}

/** A page of the teacher's own notes, laid out in sheet units: their words, in colour, beside a picture from the lesson that grows with
    each line. `upto`: the last line written so far. */
export default function NotePage({ note, upto = Infinity, lesson }: { note: NoteState; upto?: number; lesson?: Lesson }) {
  const { page, problem } = note;
  const { names, colours } = useMemo(() => {
    const names: string[] = [], colours: Pigment[] = [];
    for (const { visual } of lesson?.scenes ?? []) {
      if (!NAMED.includes(visual.type)) continue;
      const pic = pictureOf(visual);
      pic.names.forEach((name, i) => { if (name.split(" ").length <= 3 && !names.includes(name)) { names.push(name); colours.push(pic.figure.parts[i]?.colour ?? pigment(i)); } });
    }
    return { names, colours };
  }, [lesson]);
  const lines = page?.lines, side = useMemo(() => {
    if (!lines?.length || rows(lines) > 13) return null;
    const drawing = drawingFor(lines, lesson), figure = drawing ? undefined : knownFigure(lines.filter((l) => l.k === "h").map((l) => l.t).join(" "));
    return drawing || figure ? { drawing, figure } : null;
  }, [lines, lesson]);

  if (!page || !lines) return <div className="note-page !place-content-center justify-items-center text-soft">{problem ? <p>{problem}</p> : <p className="flex items-center gap-4" role="status"><Spinner />Opening your page</p>}</div>;
  // eslint-disable-next-line @next/next/no-img-element -- a data URL: there is nothing to optimise
  if (page.picture) return <div data-paper className="note-page paper note-photo" style={{ "--paper": PAPERS[(page.n - 1) % PAPERS.length] } as React.CSSProperties}><img src={page.picture} alt={`Page ${page.n} of the notes, as a picture`} className="focus-in" /></div>;
  const steps = side?.drawing ? stepsOf(side.drawing) : 0, part = upto >= lines.length - 1 ? Infinity : Math.floor(((upto + 1) / lines.length) * steps) - 1;
  const full = rows(lines) * (side ? 1 : 0.7), big = full <= 5 ? 1.4 : full <= 8.5 ? 1.2 : 1; // few words are set larger
  return (
    <div data-paper className={`note-page paper ${side ? "note-beside" : ""}`} style={{ "--paper": PAPERS[(page.n - 1) % PAPERS.length], "--k": big } as React.CSSProperties}>
      <div className="note-words">
        {lines.map((l, i) => {
          const Tag = l.k === "h" ? "h3" : "p", number = l.k === "li" ? /^\d{1,2}[.)]\s+/.exec(l.t)?.[0] : undefined;
          return (
            <Tag key={i} className={`note-${l.k} ${/^[^.]{1,40}=[^.]{1,40}$/.test(l.t) ? "note-sum" : ""} ${i > upto ? "invisible" : "note-line"}`} style={l.k === "li" ? tint(pigment(page.n + i)) : undefined}>
              {l.k === "li" && <i aria-hidden={!number}>{number?.replace(/[.)]\s*/, "")}</i>}
              {l.k === "h" ? <span>{l.t}</span> : <Words text={number ? l.t.slice(number.length) : l.t} names={names} colours={colours} />}
            </Tag>
          );
        })}
      </div>
      {side && <div className="note-pic" aria-hidden>{side.drawing ? <Visual v={side.drawing} focus={-1} onFocus={() => {}} upto={part} /> : <GrainView figure={side.figure!} clarity={Math.min(1, (upto + 2) / lines.length)} count={7000} className="h-full w-full" />}</div>}
    </div>
  );
}
