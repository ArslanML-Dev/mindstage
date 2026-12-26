import { useEffect } from "react";
import type { Lesson } from "./api";
import { modelFor } from "./models";

/** A lesson with a 3D model fetches the viewer once the page is quiet, so it also opens without internet. */
export function useSolidSoon(lesson?: Lesson | null) {
  const has = !!lesson?.scenes.some((s) => modelFor(s.title, lesson.topic));
  useEffect(() => {
    if (!has || !navigator.onLine) return;
    const id = setTimeout(() => { import("@/components/ModelWall").catch(() => { /* it loads when opened */ }); }, 4000);
    return () => clearTimeout(id);
  }, [has]);
}
