"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { sendWaiting } from "@/lib/later";
import { countVisit } from "@/lib/visits";

/** Small things every page needs: the visit count, answers that waited for the internet, and a tooltip on each icon button from the name screen readers already get. */
export default function Everywhere() {
  const path = usePathname();
  useEffect(() => countVisit(path), [path]);
  useEffect(() => { const send = () => void sendWaiting(); send(); window.addEventListener("online", send); return () => window.removeEventListener("online", send); }, []);
  useEffect(() => {
    const name = (e: PointerEvent) => {
      const b = e.target instanceof Element ? e.target.closest<HTMLElement>(".icon-btn[aria-label]") : null;
      if (b && (!b.title || b.dataset.tip === b.title)) b.title = b.dataset.tip = b.getAttribute("aria-label")!;
    };
    document.addEventListener("pointerover", name, { passive: true });
    return () => document.removeEventListener("pointerover", name);
  }, []);
  return null;
}
