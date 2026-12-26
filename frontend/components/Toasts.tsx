"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { onToast, type Toast } from "@/lib/toast";

/** Shows the newest three messages. They wait while the pointer or the keyboard is on them, and a swipe down puts one away. */
export default function Toasts() {
  const [list, setList] = useState<Toast[]>([]), [held, setHeld] = useState(false);
  const away = (id: number) => setList((l) => l.filter((t) => t.id !== id));
  useEffect(() => onToast((t) => setList((l) => [...l.filter((x) => x.text !== t.text), t].slice(-3))), []);
  const oldest = list[0];
  useEffect(() => { if (!oldest || held) return; const id = setTimeout(() => away(oldest.id), oldest.undo ? 7000 : 3200); return () => clearTimeout(id); }, [oldest, held]);
  return (
    <div className="toasts print:hidden" onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <div role="status" aria-live="polite" className="contents">{list.map((t) => <One key={t.id} t={t} onAway={() => { setHeld(false); away(t.id); }} />)}</div>
    </div>
  );
}

function One({ t, onAway }: { t: Toast; onAway: () => void }) {
  const box = useRef<HTMLDivElement>(null), from = useRef<{ y: number; at: number; id: number } | null>(null);
  const pulled = (e: React.PointerEvent) => { const d = e.clientY - from.current!.y; return d > 0 ? d : d * 0.2; }; // upwards it only gives a little
  return (
    <div ref={box} className="toast" style={{ touchAction: "pan-x" }}
      onPointerDown={(e) => { if (from.current || (e.target as HTMLElement).closest("button")) return; from.current = { y: e.clientY, at: Date.now(), id: e.pointerId }; e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.style.transition = "none"; }}
      onPointerMove={(e) => { if (from.current?.id === e.pointerId) box.current!.style.transform = `translateY(${pulled(e)}px)`; }}
      onPointerUp={(e) => { if (from.current?.id !== e.pointerId) return; const d = pulled(e), speed = d / (Date.now() - from.current.at); from.current = null; const el = box.current!; el.style.transition = ""; if (d > 30 || speed > 0.4) onAway(); else el.style.transform = ""; }}
      onPointerCancel={() => { from.current = null; box.current!.style.transition = ""; box.current!.style.transform = ""; }}>
      {t.bad && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--g-rani)]" aria-hidden />}
      <span className="min-w-0">{t.text}</span>
      {t.undo && <button type="button" onClick={() => { t.undo!(); onAway(); }} className="toast-undo"><Icon name="undo" />Undo</button>}
    </div>
  );
}
