"use client";
import { useState } from "react";
import Icon from "./Icon";

const ACCEPT = ".pdf,.pptx,.ppsx,.docx,.xlsx,.odp,.odt,.rtf,.html,.htm,.csv,.tsv,.txt,.md,.jpg,.jpeg,.png,.webp";

/** Paste notes, or bring them as a file or a photo. */
export default function NotesInput({ notes, onNotes, file, onFile, disabled }: { notes: string; onNotes: (v: string) => void; file: File | null; onFile: (f: File | null) => void; disabled?: boolean }) {
  const [over, setOver] = useState(false);
  return (
    <div className="grid gap-3 md:grid-cols-[1.6fr_1fr]">
      <textarea value={notes} onChange={(e) => onNotes(e.target.value)} rows={8} disabled={disabled} placeholder="Paste your notes here. The lesson teaches only what is in them." aria-label="Your notes" className="field resize-y disabled:opacity-60" />
      <div className="flex flex-col gap-2">
        <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) onFile(f); }}
          className={`grid min-h-36 flex-1 cursor-pointer place-content-center justify-items-center gap-1.5 rounded-xl border-[1.5px] border-dashed p-5 text-center transition-colors has-focus-visible:outline-3 has-focus-visible:outline-main ${over ? "border-main bg-raise" : "border-soft/50 hover:border-ink"}`}>
          <Icon name="file" className="text-xl text-soft" />
          <span className="font-semibold [overflow-wrap:anywhere]">{file ? file.name : "Add a file or a photo"}</span>
          <span className="text-[15px] leading-snug text-soft">PDF, PowerPoint, Word, Excel, text, or a photo of handwriting</span>
          <input type="file" accept={ACCEPT} disabled={disabled} className="sr-only" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
        </label>
        {file && <button type="button" onClick={() => onFile(null)} className="link min-h-11 self-start">Remove the file</button>}
      </div>
    </div>
  );
}
