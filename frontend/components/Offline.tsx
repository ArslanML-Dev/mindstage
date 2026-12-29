"use client";
import { useEffect, useState } from "react";

/** Keeps the 3D library and the pages already opened for days without internet, and says so when it goes. */
export default function Offline() {
  const [off, setOff] = useState(false);
  useEffect(() => { if (!off) return; const id = setTimeout(() => setOff(false), 7000); return () => clearTimeout(id); }, [off]); // said once, then out of the way of the lesson
  useEffect(() => {
    const set = () => setOff(!navigator.onLine);
    set();
    window.addEventListener("online", set); window.addEventListener("offline", set);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => { /* the site works without it */ });
    return () => { window.removeEventListener("online", set); window.removeEventListener("offline", set); };
  }, []);
  return off ? <p role="status" className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 bg-[#14211e] px-5 py-2.5 text-center text-[15px] text-[#efe9f5] lg:bottom-0 print:hidden">No internet. Lessons you opened before still work, and so does the 3D library.</p> : null;
}
