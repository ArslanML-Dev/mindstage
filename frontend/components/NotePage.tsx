"use client";
import { useMemo, useState } from "react";
import "./NotePage.css";
import GrainView from "./GrainView";
import Spinner from "./Spinner";
import Visual, { noteOf } from "./Visual";
import type { Lesson } from "@/lib/api";
import { knownFigure } from "@/lib/figures";
import { modelFor, SUBJECTS } from "@/lib/models";
import type { Pigment } from "@/lib/grains";
import type { NoteLine, NoteState } from "@/lib/useNotePage";
import { inkOf, pictureOf, pigment, stepsOf, tintOf, wordsOf } from "@/lib/visualFigure";

const NAMED = ["drawing", "model", "flowchart", "cycle"]; // pictures whose parts have short names
/** All the pages of one lesson are on the paper of its subject. */
const paperFor = (lesson?: Lesson) => { const m = lesson && modelFor(lesson.topic); return { "--paper": m ? SUBJECTS[m.subject].paper : "#eceee2" }; };
const shade = (t: string) => ({ "--t": t }) as React.CSSProperties;
const tint = (c: Pigment) => ({ "--c": `var(--g-${c})`, "--t": inkOf(c) }) as React.CSSProperties;
/** How many lines the text takes beside a picture, so that a full page keeps the whole width. */
const rows = (lines: NoteLine[]) => lines.reduce((n, l) => n + (l.k === "h" ? 2 : Math.ceil(l.t.length / 34) + 0.5), 0);
const wordsIn = (text: string) => new Set(text.toLowerCase().match(/[\p{L}]{4,}/gu) ?? []);

/** The lesson's drawing that this page talks about, if there is one. */
function drawingFor(lines: NoteLine[], lesson?: Lesson) {
  const said = wordsIn(lines.map((l) => l.t).join(" "));
  let best = 2, found: Extract<Lesson["scenes"][number]["visual"], { type: "drawing" | "model" }> | undefined;
  for (const { title, visual } of lesson?.scenes ?? []) {
    if (visual.type !== "drawing" && visual.type !== "model") continue;
    const score = [...wordsIn(`${title} ${visual.parts.map((p) => p.name).join(" ")}`)].filter((w) => said.has(w)).length;
    if (score > best) [best, found] = [score, visual];
  }
  return found;
}

/** A line with the lesson's words marked in the colour they have in its pictures, and the word being explained made strong. */
function Words({ text, names, colours }: { text: string; names: string[]; colours: string[] }) {
  const lead = /^([^:=]{2,32}?)(:| [-–] )(?=\s?\S)/.exec(text), rest = lead ? text.slice(lead[1].length) : text;
  return <>{lead && <b className="note-lead">{lead[1]}</b>}{wordsOf(rest, names).map((w, i) => (w.part === undefined ? w.text : <span key={i} className="note-term" style={shade(colours[w.part])}>{w.text}</span>))}</>;
}

/** The rows of a table that stand together, with their columns lined up. */
function Table({ rows, from, upto }: { rows: string[][]; from: number; upto: number }) {
  const wide = Math.max(...rows.map((r) => r.length)), long = rows.length > 1 && rows.some((r, i) => i && r.some((c) => /\d/.test(c))) && !rows[0].some((c) => /\d/.test(c)) || rows[0].every((c) => c.length < 24);
  const nums = rows.map((r) => Number(r[1]?.replace(/[,%\s]/g, "") || NaN)), most = Math.max(...nums.filter((n) => n >= 0)), chart = wide === 2 && rows.length > 2 && nums.slice(1).every((n) => n >= 0) && most > 0; // a list of amounts: each gets its bar
  return (
    <table className="note-table"><tbody>
      {rows.map((r, i) => <tr key={i} className={from + i > upto ? "invisible" : "note-line"}>{Array.from({ length: wide }, (_, c) => long && !i ? <th key={c}>{r[c] === "–" ? "" : r[c]}</th> : <td key={c} className={chart && c ? "note-bar" : ""} style={chart && c ? ({ "--w": `${(nums[i] / most) * 82}%` } as React.CSSProperties) : undefined}>{r[c]}</td>)}</tr>)}
    </tbody></table>
  );
}

/** A page of the teacher's own notes, laid out in sheet units: their words, in colour, beside their own picture or one from the lesson that grows with
    each line. The right of the sheet is left free for the pen. `upto`: the last line written so far. */
export default function NotePage({ note, upto = Infinity, lesson }: { note: NoteState; upto?: number; lesson?: Lesson }) {
  const { page, problem } = note, [focus, setFocus] = useState(-1);
  const { names, colours } = useMemo(() => {
    const names: string[] = [], colours: string[] = [];
    for (const { visual } of lesson?.scenes ?? []) {
      if (!NAMED.includes(visual.type)) continue;
      const pic = pictureOf(visual);
      pic.names.forEach((name, i) => { if (name.split(" ").length <= 3 && !names.includes(name)) { names.push(name); colours.push(tintOf(pic, i)); } });
    }
    return { names, colours };
  }, [lesson]);
  const lines = page?.lines, side = useMemo(() => {
    if (!lines?.length || page?.picture || rows(lines) > 13) return null;
    const drawing = drawingFor(lines, lesson), figure = drawing ? undefined : knownFigure(lines.filter((l) => l.k === "h").map((l) => l.t).join(" "));
    return drawing || figure ? { drawing, figure } : null;
  }, [lines, lesson, page?.picture]);

  if (!page || !lines) return <div className="note-page !place-content-center justify-items-center text-soft">{problem ? <p>{problem}</p> : <p className="flex items-center gap-4" role="status"><Spinner />Opening your page</p>}</div>;
  // eslint-disable-next-line @next/next/no-img-element -- a data URL: there is nothing to optimise
  if (page.picture && !lines.length) return <div data-paper className="note-page paper note-photo" style={paperFor(lesson) as React.CSSProperties}><img src={page.picture} alt={`Page ${page.n} of the notes, as a picture`} className="focus-in" /></div>;
  const steps = side?.drawing ? stepsOf(side.drawing) : 0, part = upto >= lines.length - 1 ? Infinity : Math.floor(((upto + 1) / lines.length) * steps) - 1;
  const said = side?.drawing ? noteOf(side.drawing, focus) : null;
  const few = lines.every((l) => l.k === "h") && lines.length < 3; // the first slide, or a heading over one picture
  const full = rows(lines) * (side || page.picture ? 1 : 0.7), big = full <= 5 ? 1.4 : full <= 8.5 ? 1.2 : 1; // few words are set larger
  return (
    <div data-paper className={`note-page paper ${few && !side ? (page.picture ? "note-over" : "note-first") : side || page.picture ? "note-beside" : ""}`} style={{ ...paperFor(lesson), "--k": big } as React.CSSProperties}>
      <div className="note-words">
        {lines.map((l, i) => {
          if (l.k === "tr") {
            if (lines[i - 1]?.k === "tr") return null; // drawn with the first row of its table
            const end = lines.findIndex((m, j) => j > i && m.k !== "tr");
            return <Table key={i} from={i} upto={upto} rows={lines.slice(i, end < 0 ? undefined : end).map((m) => m.t.split(" | "))} />;
          }
          const Tag = l.k === "h" ? "h3" : "p", number = l.k === "li" ? /^\d{1,2}[.)]\s+/.exec(l.t)?.[0] : undefined;
          return (
            <Tag key={i} className={`note-${l.k} ${/^[^.]{1,40}=[^.]{1,40}$/.test(l.t) ? "note-sum" : ""} ${i > upto ? "invisible" : "note-line"}`} style={l.k === "li" ? tint(pigment(page.n + i)) : undefined}>
              {l.k === "li" && <i aria-hidden={!number}>{number?.replace(/[.)]\s*/, "")}</i>}
              {l.k === "h" ? <span>{l.t}</span> : <Words text={number ? l.t.slice(number.length) : l.t} names={names} colours={colours} />}
            </Tag>
          );
        })}
      </div>
      {page.picture && <div className="note-own"><img src={page.picture} alt="" className="focus-in" /></div>}
      {side && <div className="note-pic">{side.drawing ? <><Visual v={side.drawing} focus={focus} onFocus={setFocus} upto={part} still />{said && <p key={said.name} className="part-note focus-in"><b>{said.name}</b>{said.note}</p>}</> : <GrainView figure={side.figure!} clarity={Math.min(1, (upto + 2) / lines.length)} count={7000} className="h-full w-full" />}</div>}
    </div>
  );
}
