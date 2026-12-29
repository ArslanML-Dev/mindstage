"use client";
import "./NotePage.css";
import Spinner from "./Spinner";
import type { NoteState } from "@/lib/useNotePage";
import { pigment } from "@/lib/visualFigure";

/** A page of the teacher's own notes, laid out in sheet units. `upto`: the last line written so far. */
export default function NotePage({ note, upto = Infinity }: { note: NoteState; upto?: number }) {
  const { page, problem } = note;
  if (!page) return <div className="note-page !place-content-center justify-items-center text-soft">{problem ? <p>{problem}</p> : <p className="flex items-center gap-4" role="status"><Spinner />Opening your page</p>}</div>;
  // eslint-disable-next-line @next/next/no-img-element -- a data URL: there is nothing to optimise
  if (page.picture) return <div className="note-page note-photo"><img src={page.picture} alt={`Page ${page.n} of the notes, as a picture`} className="focus-in" /></div>;
  return (
    <div className="note-page">
      {page.lines.map((l, i) => {
        const Tag = l.k === "h" ? "h3" : "p";
        return <Tag key={i} className={`note-${l.k} ${i > upto ? "invisible" : "note-line"}`} style={{ "--c": `var(--g-${pigment(i)})` } as React.CSSProperties}>{l.t}</Tag>;
      })}
    </div>
  );
}
