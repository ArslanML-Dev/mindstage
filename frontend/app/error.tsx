"use client";
import Link from "next/link";
import { useEffect } from "react";

/** When a page breaks, only the page goes: the header still works, and trying again keeps the class and its answers. */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  const old = /ChunkLoadError|Loading chunk|dynamically imported module/i.test(`${error.name} ${error.message}`); // a new version came out while this tab was open
  return (
    <div className="mx-auto max-w-xl py-14" role="alert">
      <h1>{old ? "There's a newer version" : "This page stopped working"}</h1>
      <p className="lead mt-4">{old ? "Reload to get it. Your classes and answers are safe." : "Your classes and answers are safe. Try it again, and if it keeps happening, reload the page."}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" className="btn" onClick={() => (old ? window.location.reload() : reset())}>{old ? "Reload" : "Try again"}</button>
        <Link href="/" className="btn-2">Go to the start</Link>
      </div>
    </div>
  );
}
