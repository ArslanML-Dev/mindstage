const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

/** How much was right in class, and what revision added on top. */
export default function GainBar({ before, after, total }: { before: number; after: number; total: number }) {
  const first = pct(before, total), now = pct(after, total);
  return (
    <div className="flex items-center gap-4">
      <div className="flex h-3 flex-1 overflow-hidden rounded-full bg-line" aria-hidden>
        <div className="h-full bg-mist" style={{ width: `${Math.min(first, now)}%` }} />
        {now > first && <div className="h-full bg-spot" style={{ width: `${now - first}%` }} />}
      </div>
      <p className="w-28 shrink-0 text-right text-sm tabular-nums">
        {now === first ? <b>{first}%</b> : <><span className="text-mist">{first}% to</span> <b className={now > first ? "text-spot" : "text-warn"}>{now}%</b></>}
      </p>
    </div>
  );
}

export function GainLegend() {
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-mist">
      <span className="flex items-center gap-2"><span className="h-2 w-4 rounded-full bg-mist" aria-hidden /> right in class</span>
      <span className="flex items-center gap-2"><span className="h-2 w-4 rounded-full bg-spot" aria-hidden /> added by revision</span>
    </p>
  );
}
