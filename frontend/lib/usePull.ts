import { useRef } from "react";

/** Lets a panel that came up from the bottom be pulled back down by its handle. Upwards it stretches a little and springs back. */
export function usePull(onAway: () => void) {
  const from = useRef<{ y: number; at: number; id: number } | null>(null);
  const panel = (e: React.PointerEvent) => (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-pull]")!;
  const far = (e: React.PointerEvent) => { const d = e.clientY - from.current!.y; return d > 0 ? d : -14 * Math.log1p(-d / 14); };
  return {
    onPointerDown: (e: React.PointerEvent) => { if (from.current) return; from.current = { y: e.clientY, at: Date.now(), id: e.pointerId }; e.currentTarget.setPointerCapture(e.pointerId); const p = panel(e); p.style.animation = "none"; p.style.transition = "none"; },
    onPointerMove: (e: React.PointerEvent) => { if (from.current?.id === e.pointerId) panel(e).style.transform = `translateY(${far(e)}px)`; },
    onPointerUp: (e: React.PointerEvent) => {
      if (from.current?.id !== e.pointerId) return;
      const p = panel(e), d = far(e), speed = d / Math.max(1, Date.now() - from.current.at);
      from.current = null;
      const go = d > p.offsetHeight * 0.4 || (d > 12 && speed > 0.45);
      p.style.transition = go ? "transform .22s cubic-bezier(.32,.72,0,1)" : "transform .5s cubic-bezier(.3,1.35,.5,1)"; // letting go too early springs it back
      p.style.transform = go ? "translateY(105%)" : "";
      if (go) setTimeout(onAway, 200);
    },
    onPointerCancel: (e: React.PointerEvent) => { from.current = null; const p = panel(e); p.style.transition = ""; p.style.transform = ""; },
  };
}
