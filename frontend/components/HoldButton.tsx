"use client";
import { useEffect, useRef, useState } from "react";

const HOLD = 1400;
/** For what can't be undone: it happens only when the button is held until it fills. The Enter and Space keys hold it too. */
export default function HoldButton({ children, busy = "Deleting", onHeld, className = "" }: { children: string; busy?: string; onHeld: () => void; className?: string }) {
  const [down, setDown] = useState(false), [done, setDone] = useState(false), [tip, setTip] = useState(false), timer = useRef<ReturnType<typeof setTimeout>>(undefined), touched = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);
  function press() { if (down || done) return; touched.current = true; setTip(false); setDown(true); timer.current = setTimeout(() => { setDown(false); setDone(true); onHeld(); setTimeout(() => setDone(false), 4000); }, HOLD); }
  function release() { if (!down) return; clearTimeout(timer.current); setDown(false); setTip(true); }
  const label = done ? busy : tip ? "Keep holding" : children;
  return (
    <button type="button" className={`btn-2 btn-small hold ${className}`} data-down={down || done || undefined} disabled={done} onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => { if (e.button === 0) press(); }} onPointerUp={release} onPointerLeave={release} onPointerCancel={release} onBlur={release}
      onKeyDown={(e) => { if (["Enter", " "].includes(e.key)) { e.preventDefault(); if (!e.repeat) press(); } }} onKeyUp={(e) => { if (["Enter", " "].includes(e.key)) { e.preventDefault(); release(); } }}
      onClick={() => { if (touched.current) { touched.current = false; return; } setDone(true); onHeld(); /* a screen reader or voice control: it can't hold, and the page has already asked once */ }}>
      <span aria-live="polite">{label}</span><span className="hold-fill" aria-hidden>{label}</span>
    </button>
  );
}
