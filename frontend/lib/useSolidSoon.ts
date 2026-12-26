import { useEffect } from "react";
import type { Lesson } from "./api";
import { modelFor } from "./models";

/** One loader for the page and for fetching ahead: two separate imports of it are built as two different files. */
export const loadWall = () => import("@/components/ModelWall");

/** A lesson with a 3D model fetches the viewer once the page is quiet, so it also opens without internet. */
export function useSolidSoon(lesson?: Lesson | null) {
  const has = !!lesson?.scenes.some((s) => modelFor(s.title, lesson.topic));
  useEffect(() => {
    if (!has || !navigator.onLine) return;
    const id = setTimeout(async () => {
      try {
        await loadWall();
        // On a first visit these files came before the service worker was there to keep them.
        const files = performance.getEntriesByType("resource").map((r) => new URL(r.name)).filter((u) => u.origin === location.origin && u.pathname.startsWith("/_next/static/")).map((u) => u.pathname);
        (await navigator.serviceWorker?.ready)?.active?.postMessage({ files });
      } catch { /* it loads when opened */ }
    }, 4000);
    return () => clearTimeout(id);
  }, [has]);
}
