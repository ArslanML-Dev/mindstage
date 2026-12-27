import { useEffect } from "react";

/** While something covers the lesson, its keys must not turn the lesson underneath. Escape closes it. */
export function useWallKeys(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const keys = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); onClose(); } e.stopPropagation(); };
    document.addEventListener("keydown", keys);
    return () => document.removeEventListener("keydown", keys);
  }, [open, onClose]);
}
