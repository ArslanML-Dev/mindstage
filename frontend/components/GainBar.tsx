const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

/** How much was right in class, and what revision added on top. */
export default function GainBar({ before, after, total }: { before: number; after: number; total: number }) {
  const first = pct(before, total), now = pct(after, total);
  return (
    <div className="flex items-center gap-4">
      <div className="flex h-4 flex-1 gap-1 overflow-hidden rounded-[5px] bg-raise" aria-hidden>
        <div className="h-full rounded-[5px] bg-[var(--g-ink)]" style={{ width: `${Math.min(first, now)}%` }} />
        {now > first && <div className="h-full rounded-[5px] bg-main" style={{ width: `${now - first}%` }} />}
      </div>
      <p className="w-28 shrink-0 text-right tabular-nums">{now === first ? <b>{first}%</b> : <><span className="text-soft">{first}% to</span> <b>{now}%</b></>}</p>
    </div>
  );
}

export function GainLegend() {
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-1 text-[15px] text-soft">
      <span className="flex items-center gap-2"><span className="h-3.5 w-3.5 rounded bg-[var(--g-ink)]" aria-hidden /> Right in class</span>
      <span className="flex items-center gap-2"><span className="h-3.5 w-3.5 rounded bg-main" aria-hidden /> Learned since</span>
    </p>
  );
}
