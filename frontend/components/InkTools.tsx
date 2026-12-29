"use client";
import { useState } from "react";
import Icon, { type IconName } from "./Icon";
import { PIGMENTS, type Ink, type Mark, type Tool } from "@/lib/ink";

const SHAPES: [Mark, string][] = [["line", "Line"], ["arrow", "Arrow"], ["box", "Box"], ["circle", "Circle"]];
export const FIRST_INK: Ink = { tool: "pen", colour: "rani", width: 2 };

type Props = { ink: Ink; onInk: (i: Ink) => void; undo?: () => void; redo?: () => void; clear?: () => void; touch?: boolean; children?: React.ReactNode };

/** The pens. The shapes share one button, so the row fits on a phone. */
export default function InkTools({ ink, onInk, undo, redo, clear, touch, children }: Props) {
  const [shapes, setShapes] = useState(false), [shape, setShape] = useState<Mark>("arrow");
  const set = (part: Partial<Ink>) => onInk({ ...ink, ...part });
  const tool = (t: Tool, icon: IconName, name: string) => (
    <button key={t} type="button" onClick={() => { set({ tool: t }); setShapes(false); }} aria-pressed={ink.tool === t} aria-label={name} title={name} className="tool !px-2.5"><Icon name={icon} /></button>
  );
  const isShape = SHAPES.some(([s]) => s === ink.tool);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1" role="toolbar" aria-label="Drawing tools">
      <div className="flex gap-0.5">
        {touch && tool("hand", "point", "Touch the picture")}{tool("pen", "pen", "Pen")}{tool("marker", "marker", "Highlighter")}{tool("text", "text", "Words")}
        <div className="relative">
          <button type="button" onClick={() => { set({ tool: shape }); setShapes(!shapes); }} aria-pressed={isShape} aria-expanded={shapes} aria-label="Shapes" title="Shapes" className="tool !px-2.5"><Icon name={shape as IconName} /></button>
          {shapes && (
            <div className="rise absolute bottom-full left-1/2 z-20 mb-2 flex -translate-x-1/2 gap-0.5 rounded-xl border-[1.5px] border-line bg-page p-1">
              {SHAPES.map(([s, name]) => <button key={s} type="button" onClick={() => { setShape(s); set({ tool: s }); setShapes(false); }} aria-label={name} title={name} aria-pressed={ink.tool === s} className="tool !px-2.5"><Icon name={s as IconName} /></button>)}
            </div>
          )}
        </div>
        {tool("erase", "erase", "Eraser")}
      </div>
      <div className="flex" role="group" aria-label="Colour">
        {PIGMENTS.map(([c, name]) => (
          <button key={c} type="button" onClick={() => set({ colour: c, ...((ink.tool === "erase" || ink.tool === "hand") && { tool: "pen" }) })} aria-label={name} title={name} aria-pressed={ink.colour === c} className="ink-dot" style={{ "--c": `var(--g-${c})` } as React.CSSProperties} />
        ))}
      </div>
      <div className="flex" role="group" aria-label="Size">
        {[1, 2, 3].map((w) => <button key={w} type="button" onClick={() => set({ width: w })} aria-label={["Thin", "Medium", "Thick"][w - 1]} title={["Thin", "Medium", "Thick"][w - 1]} aria-pressed={ink.width === w} className="tool grid w-11 place-items-center !px-0"><i className="rounded-full bg-current" style={{ width: 3 + w * 5, height: 3 + w * 5 }} /></button>)}
      </div>
      <div className="flex gap-0.5">
        <button type="button" onClick={undo} disabled={!undo} aria-label="Undo" title="Undo" className="icon-btn"><Icon name="undo" /></button>
        <button type="button" onClick={redo} disabled={!redo} aria-label="Redo" title="Redo" className="icon-btn"><Icon name="redo" /></button>
        <button type="button" onClick={clear} disabled={!clear} aria-label="Clear the page" title="Clear the page" className="icon-btn"><Icon name="clear" /></button>
      </div>
      {children}
    </div>
  );
}
