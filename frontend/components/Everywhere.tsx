"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { countVisit } from "@/lib/visits";

/** Small things every page needs: the visit count, and a tooltip on each icon button from the name screen readers already get. */
export default function Everywhere() {
  const path = usePathname();
  useEffect(() => countVisit(path), [path]);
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
