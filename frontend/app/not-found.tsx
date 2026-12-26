import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found · MindStage" };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl py-14">
      <h1>There&apos;s nothing at this address</h1>
      <p className="lead mt-4">The link may be old or have a letter missing. Looking for a class? Type its code.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/join" className="btn">Join with a code</Link>
        <Link href="/" className="btn-2">Go to the start</Link>
      </div>
    </div>
  );
}
