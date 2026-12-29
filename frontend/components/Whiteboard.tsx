"use client";
import { useEffect, useRef } from "react";
import Icon from "./Icon";
import InkTools from "./InkTools";
import NotePage from "./NotePage";
import SceneView from "./SceneView";
import Sheet from "./Sheet";
import type { Lesson } from "@/lib/api";
import { savePicture, type Ink } from "@/lib/ink";
import type { Lang } from "@/lib/language";
import type { InkState } from "@/lib/useInk";
import type { NoteState } from "@/lib/useNotePage";

type StageProps = { lesson: Lesson; scene: number; board: InkState; ink?: Ink | null; big?: boolean; spoken?: number; note?: NoteState; upto?: number; lang?: Lang; children?: React.ReactNode };

/** What the class is looking at: the current idea, with ink on its picture once there is any, a page of the teacher's notes, or a blank page. */
export function Stage({ lesson, scene, board, ink = null, big, spoken, note, upto, lang, children }: StageProps) {
  const page = board.page || `s${scene}`, strokes = board.at(page), current = lesson.scenes[scene];
  const draw = { strokes, ink, onAdd: (s: (typeof strokes)[number]) => board.change(page, [s], []), onErase: (gone: typeof strokes) => board.change(page, [], gone) };
  if (board.page[0] === "n" && note) return <Sheet key={page} {...draw} label={`Page ${board.page.slice(1)} of the notes`} className="sheet-page" wide><NotePage note={note} upto={upto} lesson={lesson} /></Sheet>;
  if (board.page) return <Sheet key={page} {...draw} label={`Whiteboard, page ${board.page.slice(1)}`} className="sheet-page" wide />;
  if (!ink && !strokes.length) return <SceneView scene={current} big={big} spoken={spoken} upto={upto} lang={lang}>{children}</SceneView>;
  return (
    <SceneView scene={current} big={big} spoken={spoken} upto={upto} lang={lang} sheet={(focus, onFocus, words) => <Sheet key={page} {...draw} wide words={words} className="sheet-page" visual={current.visual} focus={focus} onFocus={onFocus} upto={upto} label={`${current.title}, with your teacher's drawing on it`} />}>{children}</SceneView>
  );
}

/** The teacher's pens, and the pages they can draw on. */
export function BoardTools({ scene, board, ink, onInk, topic, notes = 0, onPage, onDone }: { notes?: number; scene: number; board: InkState; ink: Ink; onInk: (i: Ink) => void; topic: string; onPage: (page: string) => void; onDone: () => void }) {
  const page = board.page || `s${scene}`, strokes = board.at(page), row = useRef<HTMLDivElement>(null);
  const blank = [...new Set([...Object.keys(board.pages).filter((p) => p[0] === "w" && board.at(p).length), ...(board.page[0] === "w" ? [board.page] : [])])].sort();
  const next = Array.from({ length: 9 }, (_, i) => `w${i + 1}`).find((p) => !blank.includes(p));
  const { undo, redo } = board, own = board.page[0] === "n" ? Number(board.page.slice(1)) : 0; // the page of the teacher's notes on show
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).tagName === "INPUT") return;
      const k = e.key.toLowerCase();
      if (k === "z") { e.preventDefault(); (e.shiftKey ? redo : undo)(page); }
      if (k === "y") { e.preventDefault(); redo(page); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const go = (p: string, name: string) => <button key={p || "lesson"} type="button" onClick={() => onPage(p)} aria-pressed={board.page === p} className="tool">{name}</button>;
  return (
    <div ref={row} className="rise flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
      <InkTools ink={ink} onInk={onInk} touch={board.page[0] !== "w"} undo={board.canUndo(page) ? () => undo(page) : undefined} redo={board.canRedo(page) ? () => redo(page) : undefined}
        clear={strokes.length ? () => board.change(page, [], strokes) : undefined}>
        <button type="button" onClick={() => { const el = document.querySelector<HTMLElement>("[data-stage] .sheet"); if (el) savePicture(el, `${topic} ${own ? `notes ${own}` : board.page ? `page ${board.page.slice(1)}` : `idea ${scene + 1}`}`); }} aria-label="Save as a picture" title="Save as a picture" className="icon-btn max-sm:hidden"><Icon name="save" /></button>
      </InkTools>
      <div className="flex max-w-full items-center max-sm:w-full max-sm:justify-between">
        <div className="flex min-w-0 items-center gap-0.5 overflow-x-auto" role="group" aria-label="Pages">
        {go("", "Lesson")}
        {notes > 0 && (own ? (
          <span className="flex shrink-0 items-center" role="group" aria-label="My notes">
            <button type="button" onClick={() => onPage(`n${own - 1}`)} disabled={own < 2} aria-label="Previous page of my notes" className="icon-btn"><Icon name="back" /></button>
            <span className="whitespace-nowrap font-semibold tabular-nums"><span className="sr-only">Page </span>{own} of {notes}</span>
            <button type="button" onClick={() => onPage(`n${own + 1}`)} disabled={own >= notes} aria-label="Next page of my notes" className="icon-btn"><Icon name="fwd" /></button>
          </span>
        ) : go("n1", "My notes"))}
        {blank.map((p) => go(p, `Page ${p.slice(1)}`))}
        {next && <button type="button" onClick={() => onPage(next)} className="tool"><Icon name="plus" />Blank page</button>}
        </div>
        <button type="button" onClick={onDone} className="btn-2 btn-small ml-1 shrink-0">Done</button>
      </div>
      {board.problem && <p role="status" className="w-full text-[15px] text-warn">{board.problem}</p>}
    </div>
  );
}
