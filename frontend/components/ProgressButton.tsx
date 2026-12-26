"use client";
/** A submit button that becomes the progress bar for the work it started. `k` runs from 0 to 1. */
export default function ProgressButton({ busy, k, step, children, className = "" }: { busy: boolean; k: number; step: string; children: React.ReactNode; className?: string }) {
  return (
    <button className={`btn progress-btn ${busy ? "is-busy" : ""} ${className}`} disabled={busy}>
      <i style={{ transform: `scaleX(${busy ? Math.max(0.04, k) : 0})` }} aria-hidden />
      <span key={busy ? step : ""} className="relative" role={busy ? "status" : undefined}>{busy ? step : children}</span>
    </button>
  );
}
